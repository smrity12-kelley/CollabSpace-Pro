const router = require("express").Router();
const mongoose = require("mongoose");
const Message = require("../models/Message");
const Channel = require("../models/Channel");
const Conversation = require("../models/Conversation");
const Workspace = require("../models/Workspace");
const Notification = require("../models/Notification");
const User = require("../models/User");
const protect = require("../middleware/auth");

// GET /api/messages/channel/:channelId
router.get("/channel/:channelId", protect, async (req, res) => {
  try {
    const { channelId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(channelId)) {
      return res.status(400).json({ success: false, message: "Invalid channel ID" });
    }

    const channel = await Channel.findById(channelId);
    if (!channel) {
      return res.status(404).json({ success: false, message: "Channel not found" });
    }

    // Check workspace membership
    const workspace = await Workspace.findById(channel.workspace);
    if (!workspace || !workspace.members.some((m) => m.user.equals(req.user._id))) {
      return res.status(403).json({ success: false, message: "Workspace access denied" });
    }

    // Check private channel membership
    if (channel.type === "private" && !channel.members.some((id) => id.equals(req.user._id))) {
      return res.status(403).json({ success: false, message: "Access denied to private channel" });
    }

    const messages = await Message.find({ channel: channel._id, threadRoot: null })
      .populate("sender", "name username avatar status lastSeen jobTitle")
      .populate({
        path: "replyTo",
        select: "text sender attachments",
        populate: { path: "sender", select: "name username avatar" },
      })
      .populate("reactions.user", "name username avatar")
      .sort({ createdAt: 1 });

    // Aggregate reply counts for these root messages
    const messageIds = messages.map((m) => m._id);
    const replyCounts = await Message.aggregate([
      { $match: { threadRoot: { $in: messageIds } } },
      { $group: { _id: "$threadRoot", count: { $sum: 1 } } },
    ]);

    const countMap = {};
    replyCounts.forEach((rc) => {
      countMap[rc._id.toString()] = rc.count;
    });

    const messagesWithReplyCount = messages.map((m) => {
      const obj = m.toObject();
      obj.replyCount = countMap[m._id.toString()] || 0;
      return obj;
    });

    res.json({ success: true, messages: messagesWithReplyCount });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/messages/conversation/:conversationId
router.get("/conversation/:conversationId", protect, async (req, res) => {
  try {
    const { conversationId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      return res.status(400).json({ success: false, message: "Invalid conversation ID" });
    }

    const conversation = await Conversation.findById(conversationId);
    if (!conversation || !conversation.members.some((id) => id.equals(req.user._id))) {
      return res.status(403).json({ success: false, message: "Access denied to conversation" });
    }

    const messages = await Message.find({ conversation: conversation._id })
      .populate("sender", "name username avatar status lastSeen jobTitle")
      .populate({
        path: "replyTo",
        select: "text sender attachments",
        populate: { path: "sender", select: "name username avatar" },
      })
      .populate("reactions.user", "name username avatar")
      .sort({ createdAt: 1 });

    // Mark messages as read by this user
    await Message.updateMany(
      { conversation: conversation._id, sender: { $ne: req.user._id } },
      { $addToSet: { readBy: req.user._id } }
    );

    // Reset unread count for this user
    if (conversation.unread && conversation.unread.get(req.user._id.toString())) {
      conversation.unread.set(req.user._id.toString(), 0);
      await conversation.save();
    }

    if (req.io) {
      req.io.to(`conversation:${conversationId}`).emit("conversation:read", {
        conversationId,
        readBy: req.user._id.toString(),
      });
    }

    res.json({ success: true, messages });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/messages/:id/thread
router.get("/:id/thread", protect, async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: "Invalid message ID" });
    }

    const rootMessage = await Message.findById(id)
      .populate("sender", "name username avatar status lastSeen jobTitle")
      .populate("reactions.user", "name username avatar");

    if (!rootMessage) {
      return res.status(404).json({ success: false, message: "Message not found" });
    }

    const replies = await Message.find({ threadRoot: rootMessage._id })
      .populate("sender", "name username avatar status lastSeen jobTitle")
      .populate("reactions.user", "name username avatar")
      .sort({ createdAt: 1 });

    res.json({ success: true, root: rootMessage, replies });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/messages
router.post("/", protect, async (req, res) => {
  try {
    const { channelId, conversationId, text = "", replyTo = null, attachments = [] } = req.body;

    if (!text.trim() && (!attachments || attachments.length === 0)) {
      return res.status(400).json({ success: false, message: "Message content or attachment is required" });
    }

    let workspaceId = null;

    if (channelId) {
      if (!mongoose.Types.ObjectId.isValid(channelId)) {
        return res.status(400).json({ success: false, message: "Invalid channel ID" });
      }

      const channel = await Channel.findById(channelId);
      if (!channel) {
        return res.status(404).json({ success: false, message: "Channel not found" });
      }

      const workspace = await Workspace.findById(channel.workspace);
      if (!workspace || !workspace.members.some((m) => m.user.equals(req.user._id))) {
        return res.status(403).json({ success: false, message: "Workspace access denied" });
      }

      if (channel.type === "private" && !channel.members.some((id) => id.equals(req.user._id))) {
        return res.status(403).json({ success: false, message: "Access denied to private channel" });
      }

      workspaceId = channel.workspace;
    } else if (conversationId) {
      if (!mongoose.Types.ObjectId.isValid(conversationId)) {
        return res.status(400).json({ success: false, message: "Invalid conversation ID" });
      }

      const conversation = await Conversation.findById(conversationId);
      if (!conversation || !conversation.members.some((id) => id.equals(req.user._id))) {
        return res.status(403).json({ success: false, message: "Access denied to conversation" });
      }
    } else {
      return res.status(400).json({ success: false, message: "Channel ID or Conversation ID is required" });
    }

    const message = await Message.create({
      workspace: workspaceId,
      channel: channelId || null,
      conversation: conversationId || null,
      sender: req.user._id,
      text: text.trim(),
      replyTo: replyTo || null,
      attachments,
    });

    const fullMessage = await Message.findById(message._id)
      .populate("sender", "name username avatar status lastSeen jobTitle")
      .populate({
        path: "replyTo",
        select: "text sender attachments",
        populate: { path: "sender", select: "name username avatar" },
      })
      .populate("reactions.user", "name username avatar");

    const fullObj = fullMessage.toObject();
    fullObj.replyCount = 0;

    // Direct message updates
    if (conversationId) {
      const conv = await Conversation.findById(conversationId);
      if (conv) {
        conv.lastMessage = message._id;
        if (!conv.unread) conv.unread = new Map();

        for (const memberId of conv.members) {
          const mStr = memberId.toString();
          if (!memberId.equals(req.user._id)) {
            const currentUnread = conv.unread.get(mStr) || 0;
            conv.unread.set(mStr, currentUnread + 1);

            const notif = await Notification.create({
              user: memberId,
              type: "direct_message",
              title: "New Direct Message",
              text: `${req.user.name}: ${text.slice(0, 100) || "sent an attachment"}`,
              actor: req.user._id,
              message: message._id,
            });

            if (req.io) {
              const populatedNotif = await Notification.findById(notif._id).populate("actor", "name avatar");
              req.io.to(`user:${mStr}`).emit("notification:new", populatedNotif);
              req.io.to(`user:${mStr}`).emit("conversation:updated", {
                conversationId,
                lastMessage: fullObj,
                unreadCount: currentUnread + 1,
              });
            }
          }
        }
        await conv.save();
      }
    }

    // Mention notification in channels
    if (text && text.includes("@")) {
      const mentionMatches = text.match(/@([a-zA-Z0-9_]+)/g);
      if (mentionMatches) {
        const usernames = mentionMatches.map((m) => m.slice(1).toLowerCase());
        const mentionedUsers = await User.find({
          username: { $in: usernames },
          _id: { $ne: req.user._id },
        });

        for (const mentioned of mentionedUsers) {
          const notif = await Notification.create({
            user: mentioned._id,
            type: "mention",
            title: "Mentioned in channel",
            text: `${req.user.name} mentioned you: "${text.slice(0, 90)}"`,
            actor: req.user._id,
            workspace: workspaceId,
            message: message._id,
          });

          if (req.io) {
            const populatedNotif = await Notification.findById(notif._id)
              .populate("actor", "name avatar")
              .populate("workspace", "name");
            req.io.to(`user:${mentioned._id}`).emit("notification:new", populatedNotif);
          }
        }
      }
    }

    // Broadcast via socket
    if (req.io) {
      const room = channelId ? `channel:${channelId}` : `conversation:${conversationId}`;
      req.io.to(room).emit("message:new", fullObj);
    }

    res.status(201).json({ success: true, message: fullObj });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// PUT /api/messages/:id (edit message)
router.put("/:id", protect, async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: "Invalid message ID" });
    }

    const message = await Message.findById(id);
    if (!message) {
      return res.status(404).json({ success: false, message: "Message not found" });
    }

    if (!message.sender.equals(req.user._id)) {
      return res.status(403).json({ success: false, message: "You can only edit your own messages" });
    }

    if (!req.body.text || !req.body.text.trim()) {
      return res.status(400).json({ success: false, message: "Message text cannot be empty" });
    }

    message.text = req.body.text.trim();
    message.edited = true;
    await message.save();

    const fullMessage = await Message.findById(message._id)
      .populate("sender", "name username avatar status lastSeen jobTitle")
      .populate({
        path: "replyTo",
        select: "text sender attachments",
        populate: { path: "sender", select: "name username avatar" },
      })
      .populate("reactions.user", "name username avatar");

    if (req.io) {
      const room = message.channel ? `channel:${message.channel}` : `conversation:${message.conversation}`;
      req.io.to(room).emit("message:updated", fullMessage);
    }

    res.json({ success: true, message: fullMessage });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// DELETE /api/messages/:id
router.delete("/:id", protect, async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: "Invalid message ID" });
    }

    const message = await Message.findById(id);
    if (!message) {
      return res.status(404).json({ success: false, message: "Message not found" });
    }

    // Permission: Sender OR workspace Admin/Owner
    let canDelete = message.sender.equals(req.user._id);
    if (!canDelete && message.workspace) {
      const workspace = await Workspace.findById(message.workspace);
      const member = workspace?.members.find((m) => m.user.equals(req.user._id));
      if (member && ["owner", "admin"].includes(member.role)) {
        canDelete = true;
      }
    }

    if (!canDelete) {
      return res.status(403).json({ success: false, message: "Permission denied to delete this message" });
    }

    const channelId = message.channel;
    const conversationId = message.conversation;
    const threadRoot = message.threadRoot;

    await message.deleteOne();

    // Also delete replies if it's a thread root
    if (!threadRoot) {
      await Message.deleteMany({ threadRoot: message._id });
    }

    if (req.io) {
      const room = channelId ? `channel:${channelId}` : `conversation:${conversationId}`;
      req.io.to(room).emit("message:deleted", {
        messageId: id,
        channelId,
        conversationId,
        threadRoot,
      });
    }

    res.json({ success: true, messageId: id });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/messages/:id/reaction
router.post("/:id/reaction", protect, async (req, res) => {
  try {
    const { id } = req.params;
    const { emoji } = req.body;
    if (!emoji) {
      return res.status(400).json({ success: false, message: "Emoji is required" });
    }

    const message = await Message.findById(id);
    if (!message) {
      return res.status(404).json({ success: false, message: "Message not found" });
    }

    const idx = message.reactions.findIndex(
      (r) => r.user.equals(req.user._id) && r.emoji === emoji
    );

    if (idx >= 0) {
      message.reactions.splice(idx, 1);
    } else {
      message.reactions.push({ user: req.user._id, emoji });
    }

    await message.save();

    const fullMessage = await Message.findById(message._id)
      .populate("sender", "name username avatar status lastSeen jobTitle")
      .populate({
        path: "replyTo",
        select: "text sender attachments",
        populate: { path: "sender", select: "name username avatar" },
      })
      .populate("reactions.user", "name username avatar");

    if (req.io) {
      const room = message.channel ? `channel:${message.channel}` : `conversation:${message.conversation}`;
      req.io.to(room).emit("message:updated", fullMessage);
    }

    res.json({ success: true, reactions: fullMessage.reactions, message: fullMessage });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/messages/:id/pin
router.post("/:id/pin", protect, async (req, res) => {
  try {
    const { id } = req.params;
    const message = await Message.findById(id);
    if (!message) {
      return res.status(404).json({ success: false, message: "Message not found" });
    }

    message.pinned = !message.pinned;
    await message.save();

    const fullMessage = await Message.findById(message._id)
      .populate("sender", "name username avatar status lastSeen jobTitle")
      .populate({
        path: "replyTo",
        select: "text sender attachments",
        populate: { path: "sender", select: "name username avatar" },
      })
      .populate("reactions.user", "name username avatar");

    if (req.io) {
      const room = message.channel ? `channel:${message.channel}` : `conversation:${message.conversation}`;
      req.io.to(room).emit("message:updated", fullMessage);
    }

    res.json({ success: true, pinned: message.pinned, message: fullMessage });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/messages/:id/thread (thread reply)
router.post("/:id/thread", protect, async (req, res) => {
  try {
    const { id } = req.params;
    const { text, attachments = [] } = req.body;

    if (!text?.trim() && (!attachments || attachments.length === 0)) {
      return res.status(400).json({ success: false, message: "Reply text or attachment is required" });
    }

    const root = await Message.findById(id);
    if (!root) {
      return res.status(404).json({ success: false, message: "Root message not found" });
    }

    const reply = await Message.create({
      workspace: root.workspace,
      channel: root.channel,
      conversation: root.conversation,
      sender: req.user._id,
      text: text?.trim() || "",
      attachments,
      threadRoot: root._id,
    });

    const fullReply = await Message.findById(reply._id)
      .populate("sender", "name username avatar status lastSeen jobTitle")
      .populate("reactions.user", "name username avatar");

    // Count updated replies
    const totalReplies = await Message.countDocuments({ threadRoot: root._id });

    // Thread reply notification for root message author
    if (!root.sender.equals(req.user._id)) {
      const notif = await Notification.create({
        user: root.sender,
        type: "thread_reply",
        title: "Thread reply",
        text: `${req.user.name} replied to your message: "${text?.slice(0, 90)}"`,
        actor: req.user._id,
        workspace: root.workspace,
        message: reply._id,
      });

      if (req.io) {
        const popNotif = await Notification.findById(notif._id).populate("actor", "name avatar");
        req.io.to(`user:${root.sender.toString()}`).emit("notification:new", popNotif);
      }
    }

    if (req.io) {
      const room = root.channel ? `channel:${root.channel}` : `conversation:${root.conversation}`;
      // Emit the new message
      req.io.to(room).emit("message:new", fullReply);
      // Emit thread count update for root message
      req.io.to(room).emit("thread:updated", {
        rootId: root._id.toString(),
        replyCount: totalReplies,
      });
    }

    res.status(201).json({ success: true, message: fullReply, replyCount: totalReplies });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;