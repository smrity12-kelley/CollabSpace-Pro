const jwt = require("jsonwebtoken");
const User = require("../models/User");
const Message = require("../models/Message");
const Notification = require("../models/Notification");
const Workspace = require("../models/Workspace");
const Conversation = require("../models/Conversation");

const online = new Map();

function setupSocket(io) {
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) {
        return next(new Error("Authentication token required"));
      }
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id).select("-password");
      if (!user) {
        return next(new Error("User not found"));
      }
      socket.user = user;
      next();
    } catch (err) {
      next(new Error("Invalid or expired authentication token"));
    }
  });

  io.on("connection", async (socket) => {
    const uid = socket.user._id.toString();

    // Track active connection
    if (!online.has(uid)) {
      online.set(uid, new Set());
    }
    online.get(uid).add(socket.id);

    // Join personal user room for direct notifications and events
    socket.join(`user:${uid}`);

    // Update status to online
    await User.findByIdAndUpdate(uid, {
      status: "online",
      lastSeen: new Date(),
    });

    // Broadcast presence update
    io.emit("presence", { userId: uid, status: "online", lastSeen: new Date() });

    // Send active online users list to the newly connected user
    socket.emit("presence:initial", Array.from(online.keys()));

    // Channel room management
    socket.on("channel:join", (channelId) => {
      if (channelId) socket.join(`channel:${channelId}`);
    });

    socket.on("channel:leave", (channelId) => {
      if (channelId) socket.leave(`channel:${channelId}`);
    });

    // Conversation room management
    socket.on("conversation:join", (conversationId) => {
      if (conversationId) socket.join(`conversation:${conversationId}`);
    });

    socket.on("conversation:leave", (conversationId) => {
      if (conversationId) socket.leave(`conversation:${conversationId}`);
    });

    // Workspace room management
    socket.on("workspace:join", (workspaceId) => {
      if (workspaceId) socket.join(`workspace:${workspaceId}`);
    });

    socket.on("workspace:leave", (workspaceId) => {
      if (workspaceId) socket.leave(`workspace:${workspaceId}`);
    });

    // Typing indicators
    socket.on("typing", (data) => {
      const targetRoom =
        data.room ||
        (data.channelId ? `channel:${data.channelId}` : null) ||
        (data.conversationId ? `conversation:${data.conversationId}` : null);

      if (targetRoom) {
        socket.to(targetRoom).emit("typing", {
          user: {
            id: uid,
            _id: uid,
            name: socket.user.name,
            avatar: socket.user.avatar,
          },
          channelId: data.channelId,
          conversationId: data.conversationId,
          typing: data.typing !== false,
        });
      }
    });

    // Socket message send (used by real-time send or fallback)
    socket.on("message:send", async (payload) => {
      try {
        const { channelId, conversationId, text = "", attachments = [], replyTo = null, threadRoot = null } = payload;

        let workspaceId = payload.workspaceId || null;

        if (channelId && !workspaceId) {
          const Channel = require("../models/Channel");
          const ch = await Channel.findById(channelId);
          if (ch) workspaceId = ch.workspace;
        }

        const msg = await Message.create({
          workspace: workspaceId,
          channel: channelId || null,
          conversation: conversationId || null,
          sender: socket.user._id,
          text,
          attachments,
          replyTo: replyTo || null,
          threadRoot: threadRoot || null,
        });

        const fullMessage = await Message.findById(msg._id)
          .populate("sender", "name username avatar status lastSeen jobTitle")
          .populate({
            path: "replyTo",
            select: "text sender attachments",
            populate: { path: "sender", select: "name username avatar" },
          });

        const room = channelId
          ? `channel:${channelId}`
          : conversationId
          ? `conversation:${conversationId}`
          : null;

        if (room) {
          io.to(room).emit("message:new", fullMessage);
        }

        // Direct message conversation updates & notification
        if (conversationId) {
          const conv = await Conversation.findById(conversationId);
          if (conv) {
            conv.lastMessage = msg._id;
            if (!conv.unread) conv.unread = new Map();

            for (const memberId of conv.members) {
              const mStr = memberId.toString();
              if (mStr !== uid) {
                const currentUnread = conv.unread.get(mStr) || 0;
                conv.unread.set(mStr, currentUnread + 1);

                // Create and emit notification
                const notif = await Notification.create({
                  user: memberId,
                  type: "direct_message",
                  title: "New Direct Message",
                  text: `${socket.user.name}: ${text.slice(0, 100) || "sent an attachment"}`,
                  actor: socket.user._id,
                  message: msg._id,
                });

                const populatedNotif = await Notification.findById(notif._id)
                  .populate("actor", "name avatar");
                io.to(`user:${mStr}`).emit("notification:new", populatedNotif);

                // Notify receiver about conversation update
                io.to(`user:${mStr}`).emit("conversation:updated", {
                  conversationId,
                  lastMessage: fullMessage,
                  unreadCount: currentUnread + 1,
                });
              }
            }
            await conv.save();
          }
        }

        // Mentions detection in channel messages
        if (text && text.includes("@")) {
          const mentionMatches = text.match(/@([a-zA-Z0-9_]+)/g);
          if (mentionMatches) {
            const usernames = mentionMatches.map((m) => m.slice(1).toLowerCase());
            const mentionedUsers = await User.find({
              username: { $in: usernames },
              _id: { $ne: socket.user._id },
            });

            for (const mentioned of mentionedUsers) {
              const notif = await Notification.create({
                user: mentioned._id,
                type: "mention",
                title: "Mentioned in channel",
                text: `${socket.user.name} mentioned you: "${text.slice(0, 90)}"`,
                actor: socket.user._id,
                workspace: workspaceId,
                message: msg._id,
              });

              const populatedNotif = await Notification.findById(notif._id)
                .populate("actor", "name avatar")
                .populate("workspace", "name");

              io.to(`user:${mentioned._id}`).emit("notification:new", populatedNotif);
            }
          }
        }
      } catch (err) {
        socket.emit("socket:error", { message: err.message });
      }
    });

    // Message broadcast event
    socket.on("message:broadcast", (payload) => {
      const message = payload?.message;
      if (!message) return;

      const room = message.channel
        ? `channel:${message.channel._id || message.channel}`
        : message.conversation
        ? `conversation:${message.conversation._id || message.conversation}`
        : null;

      if (room) {
        io.to(room).emit("message:new", message);
      }
    });

    // Real-time reaction
    socket.on("message:reaction", async ({ messageId, emoji }) => {
      try {
        const msg = await Message.findById(messageId);
        if (!msg) return;

        const idx = msg.reactions.findIndex(
          (r) => r.user.equals(socket.user._id) && r.emoji === emoji
        );

        if (idx >= 0) {
          msg.reactions.splice(idx, 1);
        } else {
          msg.reactions.push({ user: socket.user._id, emoji });
        }

        await msg.save();

        const updated = await Message.findById(msg._id)
          .populate("sender", "name username avatar status lastSeen jobTitle")
          .populate("reactions.user", "name username avatar");

        const room = msg.channel
          ? `channel:${msg.channel}`
          : msg.conversation
          ? `conversation:${msg.conversation}`
          : null;

        if (room) {
          io.to(room).emit("message:updated", updated);
        }
      } catch (err) {
        socket.emit("socket:error", { message: err.message });
      }
    });

    // Disconnect handling
    socket.on("disconnect", async () => {
      const userSockets = online.get(uid);
      if (userSockets) {
        userSockets.delete(socket.id);
        if (userSockets.size === 0) {
          online.delete(uid);
          const now = new Date();
          await User.findByIdAndUpdate(uid, {
            status: "offline",
            lastSeen: now,
          });
          io.emit("presence", { userId: uid, status: "offline", lastSeen: now });
        }
      }
    });
  });
}

module.exports = { setupSocket };