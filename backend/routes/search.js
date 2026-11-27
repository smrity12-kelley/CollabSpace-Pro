const router = require("express").Router();
const Message = require("../models/Message");
const User = require("../models/User");
const Channel = require("../models/Channel");
const Workspace = require("../models/Workspace");
const Task = require("../models/Task");
const protect = require("../middleware/auth");

// GET /api/search?q=query
router.get("/", protect, async (req, res) => {
  try {
    const q = (req.query.q || "").trim();
    if (q.length < 2) {
      return res.json({
        success: true,
        users: [],
        channels: [],
        workspaces: [],
        messages: [],
        tasks: [],
        files: [],
      });
    }

    const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");

    // Workspaces user belongs to
    const userWorkspaces = await Workspace.find({
      "members.user": req.user._id,
      archived: false,
    });
    const workspaceIds = userWorkspaces.map((w) => w._id);

    // Channels user has access to
    const userChannels = await Channel.find({
      workspace: { $in: workspaceIds },
      $or: [{ type: "public" }, { members: req.user._id }],
    });
    const channelIds = userChannels.map((c) => c._id);

    const [users, channels, matchingWorkspaces, messages, tasks, filesRaw] = await Promise.all([
      // Users
      User.find({
        $or: [{ name: rx }, { username: rx }, { jobTitle: rx }],
      })
        .select("name username avatar status jobTitle location")
        .limit(10),

      // Channels
      Channel.find({
        _id: { $in: channelIds },
        $or: [{ name: rx }, { description: rx }],
      })
        .populate("workspace", "name")
        .select("name description type workspace")
        .limit(10),

      // Workspaces
      Workspace.find({
        _id: { $in: workspaceIds },
        $or: [{ name: rx }, { description: rx }],
      })
        .select("name description inviteCode members")
        .limit(10),

      // Messages in accessible channels or user's conversations
      Message.find({
        $or: [
          { channel: { $in: channelIds } },
          { conversation: { $ne: null } },
        ],
        text: rx,
      })
        .populate("sender", "name username avatar")
        .populate("channel", "name workspace")
        .sort({ createdAt: -1 })
        .limit(20),

      // Tasks in accessible workspaces
      Task.find({
        workspace: { $in: workspaceIds },
        $or: [{ title: rx }, { description: rx }],
      })
        .populate("assignee", "name avatar")
        .populate("workspace", "name")
        .sort({ createdAt: -1 })
        .limit(15),

      // Files attached to accessible messages
      Message.find({
        $or: [
          { channel: { $in: channelIds } },
          { conversation: { $ne: null } },
        ],
        "attachments.name": rx,
      })
        .populate("sender", "name avatar")
        .populate("channel", "name workspace")
        .select("attachments sender channel conversation createdAt")
        .sort({ createdAt: -1 })
        .limit(20),
    ]);

    // Extract individual matching files
    const files = [];
    filesRaw.forEach((msg) => {
      (msg.attachments || []).forEach((att) => {
        if (rx.test(att.name)) {
          files.push({
            url: att.url,
            name: att.name,
            type: att.type,
            size: att.size,
            sender: msg.sender,
            channel: msg.channel,
            createdAt: msg.createdAt,
            messageId: msg._id,
          });
        }
      });
    });

    res.json({
      success: true,
      users,
      channels,
      workspaces: matchingWorkspaces,
      messages,
      tasks,
      files,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;