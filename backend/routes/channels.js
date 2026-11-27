const router = require("express").Router();
const mongoose = require("mongoose");
const Channel = require("../models/Channel");
const Workspace = require("../models/Workspace");
const Message = require("../models/Message");
const protect = require("../middleware/auth");
const { getWorkspace, admin } = require("../middleware/permissions");

// GET /api/channels/:workspaceId
router.get("/:workspaceId", protect, getWorkspace, async (req, res) => {
  try {
    const channels = await Channel.find({
      workspace: req.params.workspaceId,
      $or: [{ type: "public" }, { members: req.user._id }],
    })
      .populate("createdBy", "name avatar")
      .sort({ createdAt: 1 });

    res.json({ success: true, channels });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/channels/:workspaceId
router.post("/:workspaceId", protect, getWorkspace, async (req, res) => {
  try {
    let { name, description = "", type = "public" } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: "Channel name is required" });
    }

    name = name
      .trim()
      .toLowerCase()
      .replace(/\s+/g, "-")
      .replace(/[^a-z0-9_-]/g, "");

    const exists = await Channel.findOne({
      workspace: req.params.workspaceId,
      name,
    });

    if (exists) {
      return res.status(409).json({ success: false, message: `Channel #${name} already exists in this workspace` });
    }

    // Members for public channels include all workspace members; for private it's creator plus any specified
    const members =
      type === "private"
        ? [req.user._id]
        : req.workspace.members.map((m) => m.user);

    const channel = await Channel.create({
      workspace: req.params.workspaceId,
      name,
      description: description.trim(),
      type,
      members,
      createdBy: req.user._id,
    });

    const populated = await Channel.findById(channel._id).populate("createdBy", "name avatar");

    if (req.io) {
      req.io.to(`workspace:${req.params.workspaceId}`).emit("channel:created", populated);
    }

    res.status(201).json({ success: true, channel: populated });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// PUT /api/channels/:id
router.put("/:id", protect, async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: "Invalid channel ID" });
    }

    const channel = await Channel.findById(id);
    if (!channel) {
      return res.status(404).json({ success: false, message: "Channel not found" });
    }

    const workspace = await Workspace.findById(channel.workspace);
    if (!workspace) {
      return res.status(404).json({ success: false, message: "Workspace not found" });
    }

    const member = workspace.members.find((m) => m.user.equals(req.user._id));
    if (!member || !["owner", "admin"].includes(member.role)) {
      return res.status(403).json({ success: false, message: "Admin permission required" });
    }

    if (req.body.name !== undefined) {
      const cleanName = req.body.name
        .trim()
        .toLowerCase()
        .replace(/\s+/g, "-")
        .replace(/[^a-z0-9_-]/g, "");

      if (cleanName && cleanName !== channel.name) {
        if (channel.name === "general") {
          return res.status(400).json({ success: false, message: "Cannot rename #general channel" });
        }
        const exists = await Channel.findOne({
          workspace: channel.workspace,
          name: cleanName,
          _id: { $ne: channel._id },
        });
        if (exists) {
          return res.status(409).json({ success: false, message: "A channel with this name already exists" });
        }
        channel.name = cleanName;
      }
    }

    if (req.body.description !== undefined) {
      channel.description = req.body.description.trim();
    }

    if (req.body.type !== undefined && ["public", "private"].includes(req.body.type)) {
      if (channel.name === "general" && req.body.type === "private") {
        return res.status(400).json({ success: false, message: "The general channel must remain public" });
      }
      channel.type = req.body.type;
    }

    await channel.save();

    const populated = await Channel.findById(channel._id).populate("createdBy", "name avatar");

    if (req.io) {
      req.io.to(`workspace:${channel.workspace}`).emit("channel:updated", populated);
    }

    res.json({ success: true, channel: populated });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// DELETE /api/channels/:id
router.delete("/:id", protect, async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: "Invalid channel ID" });
    }

    const channel = await Channel.findById(id);
    if (!channel) {
      return res.status(404).json({ success: false, message: "Channel not found" });
    }

    const workspace = await Workspace.findById(channel.workspace);
    if (!workspace) {
      return res.status(404).json({ success: false, message: "Workspace not found" });
    }

    const member = workspace.members.find((m) => m.user.equals(req.user._id));
    if (!member || !["owner", "admin"].includes(member.role)) {
      return res.status(403).json({ success: false, message: "Admin permission required" });
    }

    if (channel.name === "general") {
      return res.status(400).json({ success: false, message: "The #general channel cannot be deleted" });
    }

    const workspaceId = channel.workspace;
    await channel.deleteOne();
    await Message.deleteMany({ channel: id });

    if (req.io) {
      req.io.to(`workspace:${workspaceId}`).emit("channel:deleted", { channelId: id });
    }

    res.json({ success: true, channelId: id });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;