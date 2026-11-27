const router = require("express").Router();
const mongoose = require("mongoose");
const Message = require("../models/Message");
const Task = require("../models/Task");
const Workspace = require("../models/Workspace");
const Channel = require("../models/Channel");
const User = require("../models/User");
const protect = require("../middleware/auth");

// GET /api/analytics/:workspaceId
router.get("/:workspaceId", protect, async (req, res) => {
  try {
    const { workspaceId } = req.params;

    let targetWorkspaceId = workspaceId;

    // If "default" or no valid ID, fallback to user's first workspace
    if (!workspaceId || !mongoose.Types.ObjectId.isValid(workspaceId)) {
      const firstWs = await Workspace.findOne({ "members.user": req.user._id });
      if (!firstWs) {
        return res.json({
          success: true,
          stats: {
            messages: 0,
            tasks: 0,
            completedTasks: 0,
            pendingTasks: 0,
            completionRate: 0,
            members: 0,
            totalWorkspaces: 0,
            tasksByStatus: { todo: 0, in_progress: 0, review: 0, done: 0 },
            topUsers: [],
            activeChannels: [],
            activityTrends: [],
          },
        });
      }
      targetWorkspaceId = firstWs._id;
    }

    const workspace = await Workspace.findById(targetWorkspaceId);
    if (!workspace || !workspace.members.some((m) => m.user.equals(req.user._id))) {
      return res.status(403).json({ success: false, message: "Workspace access denied" });
    }

    const totalWorkspaces = await Workspace.countDocuments({ "members.user": req.user._id });

    // Aggregate Tasks counts
    const [messagesCount, tasksCount, doneCount, todoCount, inProgressCount, reviewCount] =
      await Promise.all([
        Message.countDocuments({ workspace: workspace._id }),
        Task.countDocuments({ workspace: workspace._id }),
        Task.countDocuments({ workspace: workspace._id, status: "done" }),
        Task.countDocuments({ workspace: workspace._id, status: "todo" }),
        Task.countDocuments({ workspace: workspace._id, status: "in_progress" }),
        Task.countDocuments({ workspace: workspace._id, status: "review" }),
      ]);

    const pendingCount = tasksCount - doneCount;
    const completionRate = tasksCount > 0 ? Math.round((doneCount / tasksCount) * 100) : 0;

    // Most active members (messages grouped by sender)
    const activeMembersRaw = await Message.aggregate([
      { $match: { workspace: workspace._id } },
      { $group: { _id: "$sender", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 6 },
      {
        $lookup: {
          from: "users",
          localField: "_id",
          foreignField: "_id",
          as: "user",
        },
      },
      { $unwind: "$user" },
    ]);

    const topUsers = activeMembersRaw.map((x) => ({
      userId: x.user._id,
      name: x.user.name,
      username: x.user.username,
      avatar: x.user.avatar,
      count: x.count,
    }));

    // Most active channels (messages grouped by channel)
    const activeChannelsRaw = await Message.aggregate([
      { $match: { workspace: workspace._id, channel: { $ne: null } } },
      { $group: { _id: "$channel", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 6 },
      {
        $lookup: {
          from: "channels",
          localField: "_id",
          foreignField: "_id",
          as: "channel",
        },
      },
      { $unwind: "$channel" },
    ]);

    const activeChannels = activeChannelsRaw.map((x) => ({
      channelId: x.channel._id,
      name: x.channel.name,
      type: x.channel.type,
      count: x.count,
    }));

    // 7-day genuine activity trends
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
    sevenDaysAgo.setHours(0, 0, 0, 0);

    const trendsRaw = await Message.aggregate([
      {
        $match: {
          workspace: workspace._id,
          createdAt: { $gte: sevenDaysAgo },
        },
      },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    const trendsMap = {};
    trendsRaw.forEach((t) => {
      trendsMap[t._id] = t.count;
    });

    const activityTrends = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().split("T")[0];
      const dayLabel = d.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" });
      activityTrends.push({
        date: key,
        label: dayLabel,
        count: trendsMap[key] || 0,
      });
    }

    res.json({
      success: true,
      stats: {
        workspaceName: workspace.name,
        messages: messagesCount,
        tasks: tasksCount,
        completedTasks: doneCount,
        pendingTasks: pendingCount,
        completionRate,
        members: workspace.members.length,
        totalWorkspaces,
        tasksByStatus: {
          todo: todoCount,
          in_progress: inProgressCount,
          review: reviewCount,
          done: doneCount,
        },
        topUsers,
        activeChannels,
        activityTrends,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;