const router = require("express").Router();
const mongoose = require("mongoose");
const Task = require("../models/Task");
const Workspace = require("../models/Workspace");
const Notification = require("../models/Notification");
const protect = require("../middleware/auth");
const { getWorkspace } = require("../middleware/permissions");

// GET /api/tasks/:workspaceId
router.get("/:workspaceId", protect, getWorkspace, async (req, res) => {
  try {
    const tasks = await Task.find({ workspace: req.params.workspaceId })
      .populate("assignee", "name username avatar status jobTitle")
      .populate("createdBy", "name username avatar")
      .populate("comments.user", "name username avatar")
      .sort({ createdAt: -1 });

    res.json({ success: true, tasks });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/tasks/:workspaceId
router.post("/:workspaceId", protect, getWorkspace, async (req, res) => {
  try {
    const { title, description = "", priority = "medium", status = "todo", dueDate = null, assignee = null } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({ success: false, message: "Task title is required" });
    }

    let assigneeId = null;
    if (assignee && mongoose.Types.ObjectId.isValid(assignee)) {
      const isMember = req.workspace.members.some((m) => m.user.equals(assignee));
      if (isMember) {
        assigneeId = assignee;
      }
    }

    const task = await Task.create({
      workspace: req.params.workspaceId,
      title: title.trim(),
      description: description.trim(),
      priority,
      status,
      dueDate: dueDate ? new Date(dueDate) : null,
      assignee: assigneeId,
      createdBy: req.user._id,
      comments: [],
    });

    const populatedTask = await Task.findById(task._id)
      .populate("assignee", "name username avatar status jobTitle")
      .populate("createdBy", "name username avatar")
      .populate("comments.user", "name username avatar");

    // Send notification if assigned to another user
    if (assigneeId && !req.user._id.equals(assigneeId)) {
      const notif = await Notification.create({
        user: assigneeId,
        type: "task_assignment",
        title: "Task Assigned",
        text: `${req.user.name} assigned you a task: "${task.title}"`,
        actor: req.user._id,
        workspace: req.workspace._id,
      });

      if (req.io) {
        const popNotif = await Notification.findById(notif._id).populate("actor", "name avatar");
        req.io.to(`user:${assigneeId}`).emit("notification:new", popNotif);
      }
    }

    if (req.io) {
      req.io.to(`workspace:${req.params.workspaceId}`).emit("task:created", populatedTask);
    }

    res.status(201).json({ success: true, task: populatedTask });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// PUT /api/tasks/:id
router.put("/:id", protect, async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: "Invalid task ID" });
    }

    const task = await Task.findById(id);
    if (!task) {
      return res.status(404).json({ success: false, message: "Task not found" });
    }

    // Verify workspace membership
    const workspace = await Workspace.findById(task.workspace);
    if (!workspace || !workspace.members.some((m) => m.user.equals(req.user._id))) {
      return res.status(403).json({ success: false, message: "Access denied to task's workspace" });
    }

    const previousAssignee = task.assignee?.toString();

    ["title", "description", "priority", "status"].forEach((field) => {
      if (req.body[field] !== undefined) {
        task[field] = req.body[field];
      }
    });

    if (req.body.dueDate !== undefined) {
      task.dueDate = req.body.dueDate ? new Date(req.body.dueDate) : null;
    }

    if (req.body.assignee !== undefined) {
      if (req.body.assignee === null || req.body.assignee === "") {
        task.assignee = null;
      } else if (mongoose.Types.ObjectId.isValid(req.body.assignee)) {
        const isMember = workspace.members.some((m) => m.user.equals(req.body.assignee));
        if (isMember) {
          task.assignee = req.body.assignee;
        }
      }
    }

    await task.save();

    const updatedTask = await Task.findById(task._id)
      .populate("assignee", "name username avatar status jobTitle")
      .populate("createdBy", "name username avatar")
      .populate("comments.user", "name username avatar");

    // If assigned to a new user, notify them
    if (
      task.assignee &&
      task.assignee.toString() !== previousAssignee &&
      !task.assignee.equals(req.user._id)
    ) {
      const notif = await Notification.create({
        user: task.assignee,
        type: "task_assignment",
        title: "Task Assigned",
        text: `${req.user.name} assigned you a task: "${task.title}"`,
        actor: req.user._id,
        workspace: workspace._id,
      });

      if (req.io) {
        const popNotif = await Notification.findById(notif._id).populate("actor", "name avatar");
        req.io.to(`user:${task.assignee}`).emit("notification:new", popNotif);
      }
    }

    if (req.io) {
      req.io.to(`workspace:${task.workspace}`).emit("task:updated", updatedTask);
    }

    res.json({ success: true, task: updatedTask });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// DELETE /api/tasks/:id
router.delete("/:id", protect, async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: "Invalid task ID" });
    }

    const task = await Task.findById(id);
    if (!task) {
      return res.status(404).json({ success: false, message: "Task not found" });
    }

    const workspace = await Workspace.findById(task.workspace);
    const member = workspace?.members.find((m) => m.user.equals(req.user._id));

    if (!member) {
      return res.status(403).json({ success: false, message: "Access denied" });
    }

    const canDelete =
      task.createdBy.equals(req.user._id) ||
      (task.assignee && task.assignee.equals(req.user._id)) ||
      ["owner", "admin"].includes(member.role);

    if (!canDelete) {
      return res.status(403).json({ success: false, message: "Permission denied to delete task" });
    }

    const workspaceId = task.workspace;
    await task.deleteOne();

    if (req.io) {
      req.io.to(`workspace:${workspaceId}`).emit("task:deleted", { taskId: id });
    }

    res.json({ success: true, taskId: id });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/tasks/:id/comments
router.post("/:id/comments", protect, async (req, res) => {
  try {
    const { id } = req.params;
    const { text } = req.body;

    if (!text || !text.trim()) {
      return res.status(400).json({ success: false, message: "Comment text is required" });
    }

    const task = await Task.findById(id);
    if (!task) {
      return res.status(404).json({ success: false, message: "Task not found" });
    }

    const workspace = await Workspace.findById(task.workspace);
    if (!workspace || !workspace.members.some((m) => m.user.equals(req.user._id))) {
      return res.status(403).json({ success: false, message: "Access denied" });
    }

    task.comments.push({
      user: req.user._id,
      text: text.trim(),
      createdAt: new Date(),
    });

    await task.save();

    const updatedTask = await Task.findById(task._id)
      .populate("assignee", "name username avatar status jobTitle")
      .populate("createdBy", "name username avatar")
      .populate("comments.user", "name username avatar");

    // Notify task creator or assignee if different from commenter
    const notifyTargets = new Set();
    if (task.assignee && !task.assignee.equals(req.user._id)) {
      notifyTargets.add(task.assignee.toString());
    }
    if (task.createdBy && !task.createdBy.equals(req.user._id)) {
      notifyTargets.add(task.createdBy.toString());
    }

    for (const targetId of notifyTargets) {
      const notif = await Notification.create({
        user: targetId,
        type: "task_comment",
        title: "New Task Comment",
        text: `${req.user.name} commented on "${task.title}"`,
        actor: req.user._id,
        workspace: workspace._id,
      });

      if (req.io) {
        const popNotif = await Notification.findById(notif._id).populate("actor", "name avatar");
        req.io.to(`user:${targetId}`).emit("notification:new", popNotif);
      }
    }

    if (req.io) {
      req.io.to(`workspace:${task.workspace}`).emit("task:updated", updatedTask);
    }

    res.json({ success: true, task: updatedTask });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;