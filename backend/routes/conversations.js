const router = require("express").Router();
const mongoose = require("mongoose");
const Conversation = require("../models/Conversation");
const User = require("../models/User");
const Message = require("../models/Message");
const protect = require("../middleware/auth");

// GET /api/conversations
router.get("/", protect, async (req, res) => {
  try {
    const rawConversations = await Conversation.find({ members: req.user._id })
      .populate("members", "name username avatar status lastSeen jobTitle")
      .populate({
        path: "lastMessage",
        select: "text createdAt sender attachments readBy",
        populate: { path: "sender", select: "name username avatar" },
      })
      .sort({ updatedAt: -1 });

    const conversations = rawConversations.map((c) => {
      const obj = c.toObject();
      const unreadCount = (c.unread && c.unread.get(req.user._id.toString())) || 0;
      obj.unreadCount = unreadCount;
      return obj;
    });

    res.json({ success: true, conversations });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/conversations/:id
router.get("/:id", protect, async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: "Invalid conversation ID" });
    }

    const conversation = await Conversation.findById(id)
      .populate("members", "name username avatar status lastSeen jobTitle bio location")
      .populate({
        path: "lastMessage",
        select: "text createdAt sender attachments",
        populate: { path: "sender", select: "name username avatar" },
      });

    if (!conversation || !conversation.members.some((m) => m._id.equals(req.user._id))) {
      return res.status(403).json({ success: false, message: "Access denied to conversation" });
    }

    const obj = conversation.toObject();
    obj.unreadCount = (conversation.unread && conversation.unread.get(req.user._id.toString())) || 0;

    res.json({ success: true, conversation: obj });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/conversations
router.post("/", protect, async (req, res) => {
  try {
    const { userId } = req.body;
    if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({ success: false, message: "Valid user ID is required" });
    }

    const otherUser = await User.findById(userId);
    if (!otherUser || otherUser._id.equals(req.user._id)) {
      return res.status(400).json({ success: false, message: "Cannot create conversation with yourself or invalid user" });
    }

    let conversation = await Conversation.findOne({
      members: { $all: [req.user._id, otherUser._id] },
      $expr: { $eq: [{ $size: "$members" }, 2] },
    });

    if (!conversation) {
      conversation = await Conversation.create({
        members: [req.user._id, otherUser._id],
        unread: new Map([
          [req.user._id.toString(), 0],
          [otherUser._id.toString(), 0],
        ]),
      });
    }

    const populated = await Conversation.findById(conversation._id)
      .populate("members", "name username avatar status lastSeen jobTitle")
      .populate({
        path: "lastMessage",
        select: "text createdAt sender attachments",
        populate: { path: "sender", select: "name username avatar" },
      });

    const obj = populated.toObject();
    obj.unreadCount = (populated.unread && populated.unread.get(req.user._id.toString())) || 0;

    res.json({ success: true, conversation: obj });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/conversations/:id/read
router.post("/:id/read", protect, async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: "Invalid conversation ID" });
    }

    const conversation = await Conversation.findById(id);
    if (!conversation || !conversation.members.some((m) => m.equals(req.user._id))) {
      return res.status(403).json({ success: false, message: "Access denied to conversation" });
    }

    // Mark messages as read by this user
    await Message.updateMany(
      { conversation: conversation._id, sender: { $ne: req.user._id } },
      { $addToSet: { readBy: req.user._id } }
    );

    if (conversation.unread) {
      conversation.unread.set(req.user._id.toString(), 0);
      await conversation.save();
    }

    if (req.io) {
      req.io.to(`conversation:${id}`).emit("conversation:read", {
        conversationId: id,
        readBy: req.user._id.toString(),
      });
    }

    res.json({ success: true, conversationId: id, unreadCount: 0 });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;