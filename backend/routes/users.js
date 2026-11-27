const router = require("express").Router();
const mongoose = require("mongoose");
const User = require("../models/User");
const Message = require("../models/Message");
const Workspace = require("../models/Workspace");
const Task = require("../models/Task");
const protect = require("../middleware/auth");

// GET /api/users/directory
router.get("/directory", protect, async (req, res) => {
  try {
    const users = await User.find({ _id: { $ne: req.user._id } })
      .select("name username email avatar bio jobTitle location skills status lastSeen createdAt")
      .sort({ name: 1 })
      .limit(100);

    res.json({ success: true, users });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/users/:id
router.get("/:id", protect, async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: "Invalid user ID" });
    }

    const u = await User.findById(id).select("-password");
    if (!u) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    const [messages, workspaces, tasksAssigned, tasksCompleted] = await Promise.all([
      Message.countDocuments({ sender: u._id }),
      Workspace.countDocuments({ "members.user": u._id }),
      Task.countDocuments({ assignee: u._id }),
      Task.countDocuments({ assignee: u._id, status: "done" }),
    ]);

    res.json({
      success: true,
      user: u,
      stats: {
        messages,
        workspaces,
        tasksAssigned,
        tasksCompleted,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;