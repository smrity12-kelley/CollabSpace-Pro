import { useEffect, useRef, useState, useMemo } from "react";
import {
  Hash,
  Lock,
  MoreHorizontal,
  Paperclip,
  Pin,
  Plus,
  Send,
  Smile,
  Users,
  Search,
  Check,
  MessageSquare,
  ChevronRight,
  Pencil,
  Trash2,
  Copy,
  CornerUpLeft,
  X,
  FileText,
  Download,
  Menu,
  ShieldAlert,
  Settings2,
} from "lucide-react";
import { useParams, Link, useNavigate } from "react-router-dom";
import api from "../services/api";
import { getSocket } from "../socket";
import { useAuth } from "../context";
import { Avatar, Card, Layout, Pill } from "../components";

export default function Workspace({ defaultTab }) {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [workspace, setWorkspace] = useState(null);
  const [channels, setChannels] = useState([]);
  const [channel, setChannel] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [typing, setTyping] = useState(null);
  const [membersOpen, setMembersOpen] = useState(defaultTab === "members");
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [activeThread, setActiveThread] = useState(null);
  const [threadReplies, setThreadReplies] = useState([]);
  const [threadText, setThreadText] = useState("");
  const [showPinnedOnly, setShowPinnedOnly] = useState(false);
  const [replyTarget, setReplyTarget] = useState(null);
  const [attachments, setAttachments] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [copiedId, setCopiedId] = useState(null);

  // Modals
  const [newChannelModal, setNewChannelModal] = useState(false);
  const [editChannelModal, setEditChannelModal] = useState(false);
  const [channelForm, setChannelForm] = useState({
    name: "",
    description: "",
    type: "public",
  });
  const [editForm, setEditForm] = useState({
    name: "",
    description: "",
    type: "public",
  });
  const [modalError, setModalError] = useState("");

  const bottomRef = useRef(null);
  const threadBottomRef = useRef(null);
  const fileInputRef = useRef(null);

  const currentMember = useMemo(() => {
    if (!workspace || !user) return null;
    return workspace.members?.find((m) => {
      const memberUserId = m.user?._id || m.user?.id || m.user;
      const currentUserId = user._id || user.id;
      return String(memberUserId) === String(currentUserId);
    });
  }, [workspace, user]);

  const isAdminOrOwner = currentMember && ["owner", "admin"].includes(currentMember.role);

  // Load workspace and channels
  useEffect(() => {
    let cancelled = false;

    async function loadWorkspace() {
      try {
        const [wsRes, chRes] = await Promise.all([
          api.get(`/workspaces/${id}`),
          api.get(`/channels/${id}`),
        ]);

        if (cancelled) return;

        setWorkspace(wsRes.data.workspace);
        const loadedChannels = chRes.data.channels || [];
        setChannels(loadedChannels);

        if (loadedChannels.length > 0) {
          setChannel((prev) => {
            if (prev && loadedChannels.some((c) => c._id === prev._id)) {
              return loadedChannels.find((c) => c._id === prev._id);
            }
            return loadedChannels[0];
          });
        }
      } catch (error) {
        console.error("Failed to load workspace:", error);
      }
    }

    if (id) {
      loadWorkspace();
    }

    return () => {
      cancelled = true;
    };
  }, [id]);

  // Socket room join & listeners for active channel
  useEffect(() => {
    if (!channel?._id) return;

    let active = true;
    const socket = getSocket();

    async function loadMessages() {
      try {
        const response = await api.get(`/messages/channel/${channel._id}`);
        if (active) {
          setMessages(response.data.messages || []);
        }
      } catch (error) {
        console.error("Failed to load messages:", error);
      }
    }

    loadMessages();
    socket.emit("channel:join", channel._id);

    const handleNewMessage = (msg) => {
      if (!active) return;
      const messageChannelId = msg.channel?._id || msg.channel;
      if (messageChannelId === channel._id) {
        if (msg.threadRoot) {
          // If message is in thread, update thread list if active
          setActiveThread((curr) => {
            if (curr && curr._id === msg.threadRoot) {
              setThreadReplies((prev) =>
                prev.some((r) => r._id === msg._id) ? prev : [...prev, msg]
              );
            }
            return curr;
          });
          // Update reply count in main list
          setMessages((current) =>
            current.map((item) =>
              item._id === msg.threadRoot
                ? { ...item, replyCount: (item.replyCount || 0) + 1 }
                : item
            )
          );
        } else {
          setMessages((current) => {
            if (current.some((item) => item._id === msg._id)) {
              return current;
            }
            return [...current, msg];
          });
        }
      }
    };

    const handleUpdatedMessage = (updated) => {
      if (!active) return;
      setMessages((current) =>
        current.map((item) => (item._id === updated._id ? { ...item, ...updated } : item))
      );
      setActiveThread((curr) => {
        if (curr && curr._id === updated._id) {
          return { ...curr, ...updated };
        }
        return curr;
      });
      setThreadReplies((current) =>
        current.map((item) => (item._id === updated._id ? { ...item, ...updated } : item))
      );
    };

    const handleDeletedMessage = ({ messageId }) => {
      if (!active) return;
      setMessages((current) => current.filter((item) => item._id !== messageId));
      setActiveThread((curr) => (curr?._id === messageId ? null : curr));
      setThreadReplies((current) => current.filter((item) => item._id !== messageId));
    };

    const handleTyping = (data) => {
      if (!active) return;
      if (data.channelId === channel._id) {
        setTyping(data.typing ? data.user : null);
      }
    };

    const handleThreadUpdated = ({ rootId, replyCount }) => {
      if (!active) return;
      setMessages((current) =>
        current.map((item) => (item._id === rootId ? { ...item, replyCount } : item))
      );
    };

    socket.on("message:new", handleNewMessage);
    socket.on("message:updated", handleUpdatedMessage);
    socket.on("message:deleted", handleDeletedMessage);
    socket.on("typing", handleTyping);
    socket.on("thread:updated", handleThreadUpdated);

    return () => {
      active = false;
      socket.emit("channel:leave", channel._id);
      socket.off("message:new", handleNewMessage);
      socket.off("message:updated", handleUpdatedMessage);
      socket.off("message:deleted", handleDeletedMessage);
      socket.off("typing", handleTyping);
      socket.off("thread:updated", handleThreadUpdated);
    };
  }, [channel?._id]);

  // Scroll to bottom on new messages
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Scroll to bottom in thread
  useEffect(() => {
    threadBottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [threadReplies]);

  // Load thread replies when activeThread changes
  useEffect(() => {
    if (!activeThread) return;
    let active = true;

    api
      .get(`/messages/${activeThread._id}/thread`)
      .then((res) => {
        if (active) {
          setThreadReplies(res.data.replies || []);
        }
      })
      .catch((err) => console.error("Failed to load thread:", err));

    return () => {
      active = false;
    };
  }, [activeThread?._id]);

  // Send Message in Channel
  async function sendMessage(e) {
    e?.preventDefault();
    const messageText = text.trim();
    if ((!messageText && attachments.length === 0) || !channel?._id) return;

    try {
      const payload = {
        channelId: channel._id,
        text: messageText,
        attachments,
        replyTo: replyTarget?._id || null,
      };

      const res = await api.post("/messages", payload);
      const newMsg = res.data.message;

      setMessages((current) => {
        if (current.some((m) => m._id === newMsg._id)) return current;
        return [...current, newMsg];
      });

      setText("");
      setAttachments([]);
      setReplyTarget(null);
      setShowEmojiPicker(false);

      getSocket().emit("typing", {
        channelId: channel._id,
        typing: false,
      });
    } catch (err) {
      console.error("Failed to send message:", err);
    }
  }

  // Send Thread Reply
  async function sendThreadReply(e) {
    e?.preventDefault();
    const replyContent = threadText.trim();
    if (!replyContent || !activeThread?._id) return;

    try {
      const res = await api.post(`/messages/${activeThread._id}/thread`, {
        text: replyContent,
      });

      setThreadReplies((prev) => [...prev, res.data.message]);
      setThreadText("");

      // Update reply count on root message in list
      setMessages((current) =>
        current.map((item) =>
          item._id === activeThread._id
            ? { ...item, replyCount: (item.replyCount || 0) + 1 }
            : item
        )
      );
    } catch (err) {
      console.error("Failed to send thread reply:", err);
    }
  }

  // File Upload
  async function handleFileUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 15 * 1024 * 1024) {
      alert("File size exceeds 15MB limit.");
      return;
    }

    setUploading(true);
    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await api.post("/uploads", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setAttachments((prev) => [...prev, res.data.file]);
    } catch (err) {
      console.error("Upload error:", err);
      alert(err.response?.data?.message || "File upload failed");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  // React to Message
  async function reactToMessage(msg, emoji) {
    try {
      const res = await api.post(`/messages/${msg._id}/reaction`, { emoji });
      setMessages((current) =>
        current.map((item) => (item._id === msg._id ? { ...item, reactions: res.data.reactions } : item))
      );
    } catch (err) {
      console.error("Failed to react:", err);
    }
  }

  // Edit Message
  async function editMessage(msg, newText) {
    try {
      const res = await api.put(`/messages/${msg._id}`, { text: newText });
      setMessages((current) =>
        current.map((item) => (item._id === msg._id ? { ...item, ...res.data.message } : item))
      );
    } catch (err) {
      console.error("Failed to edit:", err);
    }
  }

  // Delete Message
  async function deleteMessage(msg) {
    if (!window.confirm("Are you sure you want to delete this message?")) return;
    try {
      await api.delete(`/messages/${msg._id}`);
      setMessages((current) => current.filter((item) => item._id !== msg._id));
      if (activeThread?._id === msg._id) setActiveThread(null);
    } catch (err) {
      console.error("Failed to delete message:", err);
    }
  }

  // Toggle Pin
  async function togglePin(msg) {
    try {
      const res = await api.post(`/messages/${msg._id}/pin`);
      setMessages((current) =>
        current.map((item) => (item._id === msg._id ? { ...item, pinned: res.data.pinned } : item))
      );
    } catch (err) {
      console.error("Failed to pin message:", err);
    }
  }

  // Copy message text
  function copyMessageText(msg) {
    navigator.clipboard.writeText(msg.text || "");
    setCopiedId(msg._id);
    setTimeout(() => setCopiedId(null), 2000);
  }

  // Create Channel
  async function createChannel(e) {
    e.preventDefault();
    setModalError("");
    if (!channelForm.name.trim()) return;

    try {
      const res = await api.post(`/channels/${id}`, {
        name: channelForm.name.trim(),
        description: channelForm.description.trim(),
        type: channelForm.type,
      });

      const created = res.data.channel;
      setChannels((prev) => [...prev, created]);
      setChannel(created);
      setChannelForm({ name: "", description: "", type: "public" });
      setNewChannelModal(false);
    } catch (err) {
      setModalError(err.response?.data?.message || "Failed to create channel");
    }
  }

  // Edit Channel
  async function handleEditChannel(e) {
    e.preventDefault();
    setModalError("");
    if (!channel?._id) return;

    try {
      const res = await api.put(`/channels/${channel._id}`, editForm);
      const updated = res.data.channel;
      setChannels((prev) => prev.map((c) => (c._id === updated._id ? updated : c)));
      setChannel(updated);
      setEditChannelModal(false);
    } catch (err) {
      setModalError(err.response?.data?.message || "Failed to edit channel");
    }
  }

  // Delete Channel
  async function handleDeleteChannel() {
    if (!channel?._id) return;
    if (channel.name === "general") {
      alert("The #general channel cannot be deleted.");
      return;
    }
    if (!window.confirm(`Are you sure you want to delete #${channel.name}? All messages will be permanently removed.`)) {
      return;
    }

    try {
      await api.delete(`/channels/${channel._id}`);
      const remaining = channels.filter((c) => c._id !== channel._id);
      setChannels(remaining);
      setChannel(remaining[0] || null);
      setEditChannelModal(false);
    } catch (err) {
      alert(err.response?.data?.message || "Failed to delete channel");
    }
  }

  const displayedMessages = useMemo(() => {
    if (showPinnedOnly) {
      return messages.filter((m) => m.pinned);
    }
    return messages;
  }, [messages, showPinnedOnly]);

  if (!workspace) {
    return (
      <Layout>
        <div className="flex min-h-[70vh] items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#153b32] border-t-transparent" />
            <span className="text-sm font-bold text-[#71807a]">Loading workspace...</span>
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="mx-auto max-w-[1520px] px-2 py-3 sm:px-4 sm:py-5">
        <div className="relative flex h-[calc(100vh-100px)] min-h-[650px] overflow-hidden rounded-[28px] border border-[#dce3dc] bg-[#f8f7f2] shadow-sm">
          {/* Sidebar */}
          <aside
            className={`fixed inset-y-0 left-0 z-40 w-[280px] flex-shrink-0 flex-col border-r border-[#dce3dc] bg-[#edf0eb] transition-transform duration-200 md:static md:flex ${
              mobileSidebarOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
            }`}
          >
            {/* Workspace Header */}
            <div className="border-b border-[#dce3dc] p-5">
              <div className="flex items-center justify-between">
                <div className="min-w-0">
                  <h2 className="truncate text-lg font-black text-[#173d32]">{workspace.name}</h2>
                  <p className="mt-0.5 truncate text-xs text-[#718078]">
                    {workspace.description || "Team workspace"}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setMobileSidebarOpen(false)}
                    className="rounded-lg p-1.5 text-[#718078] hover:bg-white md:hidden"
                  >
                    <X size={18} />
                  </button>
                </div>
              </div>
            </div>

            {/* Channels & Workspace Navigation */}
            <div className="flex-1 overflow-y-auto p-4">
              <div className="mb-2.5 flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-wider text-[#718078]">
                  Channels ({channels.length})
                </span>
                <button
                  onClick={() => {
                    setModalError("");
                    setNewChannelModal(true);
                  }}
                  className="rounded-lg p-1 text-[#526159] hover:bg-white"
                  title="Create channel"
                >
                  <Plus size={16} />
                </button>
              </div>

              <div className="space-y-1">
                {channels.map((item) => {
                  const active = channel?._id === item._id;
                  return (
                    <button
                      key={item._id}
                      onClick={() => {
                        setChannel(item);
                        setMobileSidebarOpen(false);
                        setActiveThread(null);
                        setShowPinnedOnly(false);
                      }}
                      className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-bold transition ${
                        active
                          ? "bg-[#173d32] text-white shadow-sm"
                          : "text-[#526159] hover:bg-white"
                      }`}
                    >
                      {item.type === "private" ? <Lock size={15} /> : <Hash size={16} />}
                      <span className="truncate">{item.name}</span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-8 border-t border-[#dce3dc]/80 pt-5">
                <span className="mb-2.5 block text-xs font-black uppercase tracking-wider text-[#718078]">
                  Workspace Tools
                </span>
                <div className="space-y-1">
                  <button
                    onClick={() => {
                      setMembersOpen(true);
                      setMobileSidebarOpen(false);
                    }}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-bold transition ${
                      membersOpen ? "bg-[#173d32] text-white" : "text-[#526159] hover:bg-white"
                    }`}
                  >
                    <Users size={16} />
                    <span>Members ({workspace.members?.length || 0})</span>
                  </button>

                  <Link
                    to={`/analytics/${id}`}
                    className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold text-[#526159] transition hover:bg-white"
                  >
                    <Check size={16} />
                    <span>Analytics</span>
                  </Link>
                </div>
              </div>
            </div>

            {/* Current user badge in sidebar */}
            <div className="border-t border-[#dce3dc] p-4">
              <Link to="/profile" className="flex items-center gap-3 rounded-xl p-1 transition hover:bg-white">
                <Avatar user={user} size={38} online />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-[#173d32]">{user?.name || "You"}</p>
                  <p className="truncate text-xs text-[#718078]">
                    {user?.username ? `@${user.username}` : "Online"}
                  </p>
                </div>
                <Pill>Online</Pill>
              </Link>
            </div>
          </aside>

          {/* Main Chat Area */}
          <main className="flex min-w-0 flex-1 flex-col">
            {/* Header */}
            <header className="flex h-[68px] items-center justify-between border-b border-[#dce3dc] bg-white px-4 sm:px-6">
              <div className="flex min-w-0 items-center gap-3">
                <button
                  onClick={() => setMobileSidebarOpen(true)}
                  className="rounded-xl p-2 text-[#65726b] hover:bg-[#f0f3ef] md:hidden"
                >
                  <Menu size={20} />
                </button>

                <div className="flex items-center gap-2">
                  {channel?.type === "private" ? (
                    <Lock size={18} className="text-[#65726b]" />
                  ) : (
                    <Hash size={19} className="text-[#65726b]" />
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h1 className="truncate text-base font-black text-[#173d32] sm:text-lg">
                        {channel?.name || "Select a channel"}
                      </h1>
                      {isAdminOrOwner && channel && (
                        <button
                          onClick={() => {
                            setEditForm({
                              name: channel.name,
                              description: channel.description || "",
                              type: channel.type || "public",
                            });
                            setModalError("");
                            setEditChannelModal(true);
                          }}
                          className="rounded-lg p-1 text-[#718078] hover:bg-[#f0f3ef]"
                          title="Channel settings"
                        >
                          <Settings2 size={15} />
                        </button>
                      )}
                    </div>
                    {channel?.description && (
                      <p className="hidden truncate text-xs text-[#7b877f] sm:block">
                        {channel.description}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-1.5 sm:gap-2">
                <button
                  onClick={() => setShowPinnedOnly((prev) => !prev)}
                  className={`flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-bold transition ${
                    showPinnedOnly
                      ? "bg-[#173d32] text-white"
                      : "text-[#65726b] hover:bg-[#f0f3ef]"
                  }`}
                  title="Filter pinned messages"
                >
                  <Pin size={15} />
                  <span className="hidden sm:inline">
                    {showPinnedOnly ? "Show all" : "Pinned"}
                  </span>
                </button>

                <button
                  onClick={() => setMembersOpen((val) => !val)}
                  className={`rounded-xl p-2.5 transition ${
                    membersOpen ? "bg-[#173d32] text-white" : "text-[#65726b] hover:bg-[#f0f3ef]"
                  }`}
                  title="Toggle members"
                >
                  <Users size={18} />
                </button>
              </div>
            </header>

            {/* Messages Feed */}
            <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-6">
              {showPinnedOnly && (
                <div className="mb-4 flex items-center justify-between rounded-xl bg-[#e7e3fb]/60 px-4 py-2 text-xs font-bold text-[#173d32]">
                  <span>Showing pinned messages only</span>
                  <button onClick={() => setShowPinnedOnly(false)} className="underline">
                    Clear filter
                  </button>
                </div>
              )}

              {displayedMessages.length === 0 ? (
                <div className="flex h-full min-h-[300px] flex-col items-center justify-center text-center">
                  <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#e8ddd9] text-[#173d32]">
                    <MessageSquare size={24} />
                  </div>
                  <h3 className="text-lg font-black text-[#173d32]">
                    {showPinnedOnly ? "No pinned messages" : `Welcome to #${channel?.name}`}
                  </h3>
                  <p className="mt-1 max-w-sm text-xs text-[#78847d]">
                    {showPinnedOnly
                      ? "Pin important updates or reference materials to find them easily here."
                      : "This is the start of the channel. Send a message to get your team rolling."}
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {displayedMessages.map((msg) => (
                    <MessageRow
                      key={msg._id}
                      msg={msg}
                      isOwn={
                        String(msg.sender?._id || msg.sender?.id) ===
                        String(user?._id || user?.id)
                      }
                      canModerate={isAdminOrOwner}
                      onReact={reactToMessage}
                      onEdit={editMessage}
                      onDelete={deleteMessage}
                      onPin={togglePin}
                      onReply={() => setReplyTarget(msg)}
                      onOpenThread={() => setActiveThread(msg)}
                      onCopy={() => copyMessageText(msg)}
                      isCopied={copiedId === msg._id}
                    />
                  ))}

                  {typing && (
                    <div className="flex items-center gap-2 text-xs italic text-[#7c8881]">
                      <span className="h-1.5 w-1.5 animate-ping rounded-full bg-[#173d32]" />
                      <span>{typing.name || "Someone"} is typing...</span>
                    </div>
                  )}

                  <div ref={bottomRef} />
                </div>
              )}
            </div>

            {/* Composer */}
            <div className="border-t border-[#dce3dc] bg-white p-3 sm:p-4">
              {replyTarget && (
                <div className="mb-2 flex items-center justify-between rounded-xl bg-[#f0f3ef] px-3 py-1.5 text-xs text-[#30483f]">
                  <div className="flex items-center gap-2 truncate">
                    <CornerUpLeft size={14} className="text-[#173d32]" />
                    <span className="font-bold">Replying to {replyTarget.sender?.name}:</span>
                    <span className="truncate italic">{replyTarget.text || "Attachment"}</span>
                  </div>
                  <button
                    onClick={() => setReplyTarget(null)}
                    className="rounded p-1 hover:bg-white"
                  >
                    <X size={14} />
                  </button>
                </div>
              )}

              {attachments.length > 0 && (
                <div className="mb-2 flex flex-wrap gap-2">
                  {attachments.map((file, idx) => (
                    <div
                      key={idx}
                      className="flex items-center gap-2 rounded-xl border border-[#dce3dc] bg-[#f8f9f6] px-3 py-1 text-xs"
                    >
                      <FileText size={14} className="text-[#173d32]" />
                      <span className="max-w-[150px] truncate font-bold">{file.name}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setAttachments((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="text-[#8a5149] hover:opacity-75"
                      >
                        <X size={12} />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <form onSubmit={sendMessage}>
                <div className="rounded-2xl border border-[#d8dfd9] bg-[#f8f9f6] p-2">
                  <div className="flex items-end gap-1.5 sm:gap-2">
                    <input
                      type="file"
                      ref={fileInputRef}
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={uploading}
                      onClick={() => fileInputRef.current?.click()}
                      className="rounded-xl p-2 text-[#66736b] hover:bg-white"
                      title="Attach file"
                    >
                      <Paperclip size={18} />
                    </button>

                    <textarea
                      value={text}
                      onChange={(e) => {
                        setText(e.target.value);
                        if (channel?._id) {
                          getSocket().emit("typing", {
                            channelId: channel._id,
                            typing: e.target.value.length > 0,
                          });
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          sendMessage(e);
                        }
                      }}
                      placeholder={`Message #${channel?.name || "channel"}...`}
                      rows={1}
                      className="max-h-32 min-h-[40px] flex-1 resize-none bg-transparent px-2 py-2 text-sm outline-none placeholder:text-[#9aa49e]"
                    />

                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setShowEmojiPicker((prev) => !prev)}
                        className="rounded-xl p-2 text-[#66736b] hover:bg-white"
                        title="Add emoji"
                      >
                        <Smile size={18} />
                      </button>

                      {showEmojiPicker && (
                        <div className="absolute bottom-11 right-0 z-50 flex gap-1 rounded-2xl border border-[#dce3dc] bg-white p-2 shadow-xl">
                          {["👍", "❤️", "😂", "🎉", "🚀", "🔥", "👀"].map((emoji) => (
                            <button
                              key={emoji}
                              type="button"
                              onClick={() => {
                                setText((prev) => prev + emoji);
                                setShowEmojiPicker(false);
                              }}
                              className="rounded-lg p-1.5 text-base hover:bg-[#f0f3ef]"
                            >
                              {emoji}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <button
                      type="submit"
                      disabled={(!text.trim() && attachments.length === 0) || uploading}
                      className="rounded-xl bg-[#173d32] p-2.5 text-white transition hover:bg-[#245747] disabled:cursor-not-allowed disabled:opacity-40"
                      title="Send message"
                    >
                      <Send size={16} />
                    </button>
                  </div>
                </div>

                <div className="mt-2 flex items-center justify-between px-1 text-[11px] text-[#9aa49e]">
                  <span>Press Enter to send • Shift + Enter for new line</span>
                  {uploading && <span className="font-bold text-[#173d32]">Uploading file...</span>}
                </div>
              </form>
            </div>
          </main>

          {/* Thread Drawer */}
          {activeThread && (
            <aside className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-[#dce3dc] bg-white shadow-2xl lg:static lg:z-auto lg:shadow-none">
              <div className="flex h-[68px] items-center justify-between border-b border-[#dce3dc] px-5">
                <div className="flex items-center gap-2">
                  <h3 className="font-black text-[#173d32]">Thread</h3>
                  <span className="text-xs text-[#718078]">#{channel?.name}</span>
                </div>
                <button
                  onClick={() => setActiveThread(null)}
                  className="rounded-xl p-2 text-[#718078] hover:bg-[#f0f3ef]"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Thread Feed */}
              <div className="flex-1 overflow-y-auto p-5">
                {/* Root Message */}
                <div className="border-b border-[#edf0ec] pb-4">
                  <div className="flex items-start gap-3">
                    <Avatar user={activeThread.sender} size={40} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-[#173d32]">
                          {activeThread.sender?.name}
                        </span>
                        <span className="text-[10px] text-[#8a958f]">
                          {new Date(activeThread.createdAt).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-[#30483f]">{activeThread.text}</p>
                    </div>
                  </div>
                </div>

                {/* Replies list */}
                <div className="mt-4 space-y-4">
                  <span className="text-[11px] font-black uppercase tracking-wider text-[#718078]">
                    {threadReplies.length} {threadReplies.length === 1 ? "Reply" : "Replies"}
                  </span>

                  {threadReplies.map((reply) => (
                    <div key={reply._id} className="flex items-start gap-3">
                      <Avatar user={reply.sender} size={32} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-[#173d32]">
                            {reply.sender?.name}
                          </span>
                          <span className="text-[10px] text-[#8a958f]">
                            {new Date(reply.createdAt).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                        </div>
                        <p className="mt-1 rounded-xl bg-[#f0f3ef] px-3 py-2 text-xs text-[#30483f]">
                          {reply.text}
                        </p>
                      </div>
                    </div>
                  ))}
                  <div ref={threadBottomRef} />
                </div>
              </div>

              {/* Thread Composer */}
              <div className="border-t border-[#dce3dc] p-4">
                <form onSubmit={sendThreadReply} className="flex gap-2">
                  <input
                    value={threadText}
                    onChange={(e) => setThreadText(e.target.value)}
                    placeholder="Reply in thread..."
                    className="flex-1 rounded-xl border border-[#d8dfd9] px-3 py-2 text-xs outline-none focus:border-[#173d32]"
                  />
                  <button
                    type="submit"
                    disabled={!threadText.trim()}
                    className="rounded-xl bg-[#173d32] px-4 py-2 text-xs font-bold text-white hover:bg-[#245747] disabled:opacity-40"
                  >
                    Reply
                  </button>
                </form>
              </div>
            </aside>
          )}

          {/* Members Panel */}
          {membersOpen && !activeThread && (
            <aside className="hidden w-[280px] flex-shrink-0 flex-col border-l border-[#dce3dc] bg-white lg:flex">
              <div className="flex h-[68px] items-center justify-between border-b border-[#dce3dc] px-5">
                <h3 className="font-black text-[#173d32]">Members</h3>
                <button
                  onClick={() => setMembersOpen(false)}
                  className="rounded-lg p-1.5 text-[#718078] hover:bg-[#f0f3ef]"
                >
                  <ChevronRight size={18} />
                </button>
              </div>

              {/* Invite Code Card */}
              <div className="border-b border-[#edf0ec] p-4">
                <div className="rounded-2xl bg-[#edf0eb] p-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#718078]">Workspace Invite Code</span>
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(workspace.inviteCode || "");
                        alert("Invite code copied to clipboard!");
                      }}
                      className="rounded p-1 hover:bg-white"
                      title="Copy invite code"
                    >
                      <Copy size={13} />
                    </button>
                  </div>
                  <p className="mt-1 font-mono font-black tracking-widest text-[#173d32]">
                    {workspace.inviteCode}
                  </p>
                </div>
              </div>

              {/* Members List */}
              <div className="flex-1 overflow-y-auto p-3">
                <div className="space-y-1">
                  {(workspace.members || []).map((m) => {
                    const memberUser = m.user || m;
                    return (
                      <Link
                        key={memberUser._id || m._id}
                        to={`/user/${memberUser._id}`}
                        className="flex items-center gap-3 rounded-xl p-2.5 transition hover:bg-[#f5f6f3]"
                      >
                        <Avatar
                          user={memberUser}
                          size={36}
                          online={memberUser?.status === "online"}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-bold text-[#173d32]">
                            {memberUser?.name || "Member"}
                          </p>
                          <p className="truncate text-[10px] text-[#718078]">
                            {memberUser?.jobTitle || m.role || "Member"}
                          </p>
                        </div>
                        {m.role && m.role !== "member" && (
                          <span className="rounded-md bg-[#e7e3fb] px-1.5 py-0.5 text-[9px] font-black uppercase text-[#173d32]">
                            {m.role}
                          </span>
                        )}
                      </Link>
                    );
                  })}
                </div>
              </div>
            </aside>
          )}
        </div>
      </div>

      {/* Modal: Create Channel */}
      {newChannelModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-[26px] bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-xl font-black text-[#173d32]">Create Channel</h2>
              <button
                onClick={() => setNewChannelModal(false)}
                className="rounded-xl p-2 hover:bg-[#f0f3ef]"
              >
                <X size={18} />
              </button>
            </div>

            {modalError && (
              <div className="mb-4 rounded-xl bg-red-50 p-3 text-xs font-bold text-red-700">
                {modalError}
              </div>
            )}

            <form onSubmit={createChannel} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-bold text-[#30483f]">Name</label>
                <div className="relative flex items-center">
                  <span className="absolute left-3 text-sm text-[#718078]">#</span>
                  <input
                    required
                    value={channelForm.name}
                    onChange={(e) =>
                      setChannelForm((prev) => ({ ...prev, name: e.target.value }))
                    }
                    placeholder="e.g. project-updates"
                    className="w-full rounded-xl border border-[#d8dfd9] py-2.5 pl-8 pr-3 text-sm outline-none focus:border-[#173d32]"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[#30483f]">Description</label>
                <textarea
                  value={channelForm.description}
                  onChange={(e) =>
                    setChannelForm((prev) => ({ ...prev, description: e.target.value }))
                  }
                  placeholder="What is this channel about?"
                  rows={2}
                  className="w-full resize-none rounded-xl border border-[#d8dfd9] p-3 text-sm outline-none focus:border-[#173d32]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[#30483f]">Visibility</label>
                <select
                  value={channelForm.type}
                  onChange={(e) =>
                    setChannelForm((prev) => ({ ...prev, type: e.target.value }))
                  }
                  className="w-full rounded-xl border border-[#d8dfd9] bg-white p-2.5 text-sm outline-none focus:border-[#173d32]"
                >
                  <option value="public">Public - anyone in workspace can view and join</option>
                  <option value="private">Private - only invited members can view</option>
                </select>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setNewChannelModal(false)}
                  className="flex-1 rounded-xl border border-[#d8dfd9] py-2.5 text-xs font-bold text-[#526159] hover:bg-[#f5f6f3]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 rounded-xl bg-[#173d32] py-2.5 text-xs font-black text-white hover:bg-[#245747]"
                >
                  Create Channel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Edit Channel */}
      {editChannelModal && channel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-[26px] bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-xl font-black text-[#173d32]">Channel Settings</h2>
              <button
                onClick={() => setEditChannelModal(false)}
                className="rounded-xl p-2 hover:bg-[#f0f3ef]"
              >
                <X size={18} />
              </button>
            </div>

            {modalError && (
              <div className="mb-4 rounded-xl bg-red-50 p-3 text-xs font-bold text-red-700">
                {modalError}
              </div>
            )}

            <form onSubmit={handleEditChannel} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-bold text-[#30483f]">Channel Name</label>
                <input
                  required
                  disabled={channel.name === "general"}
                  value={editForm.name}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, name: e.target.value }))}
                  className="w-full rounded-xl border border-[#d8dfd9] px-3 py-2.5 text-sm outline-none focus:border-[#173d32] disabled:bg-gray-100"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[#30483f]">Description</label>
                <textarea
                  value={editForm.description}
                  onChange={(e) =>
                    setEditForm((prev) => ({ ...prev, description: e.target.value }))
                  }
                  rows={2}
                  className="w-full resize-none rounded-xl border border-[#d8dfd9] p-3 text-sm outline-none focus:border-[#173d32]"
                />
              </div>

              {channel.name !== "general" && (
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#30483f]">Type</label>
                  <select
                    value={editForm.type}
                    onChange={(e) => setEditForm((prev) => ({ ...prev, type: e.target.value }))}
                    className="w-full rounded-xl border border-[#d8dfd9] bg-white p-2.5 text-sm outline-none focus:border-[#173d32]"
                  >
                    <option value="public">Public</option>
                    <option value="private">Private</option>
                  </select>
                </div>
              )}

              <div className="flex gap-2 pt-2">
                {channel.name !== "general" && (
                  <button
                    type="button"
                    onClick={handleDeleteChannel}
                    className="rounded-xl border border-red-200 px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-50"
                  >
                    Delete Channel
                  </button>
                )}
                <button
                  type="submit"
                  className="ml-auto rounded-xl bg-[#173d32] px-5 py-2.5 text-xs font-black text-white hover:bg-[#245747]"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
}

// Subcomponent: MessageRow
function MessageRow({
  msg,
  isOwn,
  canModerate,
  onReact,
  onEdit,
  onDelete,
  onPin,
  onReply,
  onOpenThread,
  onCopy,
  isCopied,
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [editText, setEditText] = useState(msg.text || "");

  function handleSaveEdit() {
    if (!editText.trim() || editText === msg.text) {
      setIsEditing(false);
      return;
    }
    onEdit(msg, editText.trim());
    setIsEditing(false);
  }

  // Parse @mentions in text
  const renderedContent = useMemo(() => {
    if (!msg.text) return null;
    const parts = msg.text.split(/(@[a-zA-Z0-9_]+)/g);
    return parts.map((part, i) => {
      if (part.startsWith("@")) {
        return (
          <span
            key={i}
            className="rounded-md bg-[#e7e3fb] px-1.5 py-0.5 font-bold text-[#173d32]"
          >
            {part}
          </span>
        );
      }
      return part;
    });
  }, [msg.text]);

  return (
    <div className="group relative flex items-start gap-3 rounded-2xl p-2 transition hover:bg-black/[0.02]">
      {/* Sender Avatar */}
      <Link to={`/user/${msg.sender?._id || msg.sender?.id}`}>
        <Avatar
          user={msg.sender}
          size={38}
          online={msg.sender?.status === "online"}
        />
      </Link>

      <div className="min-w-0 flex-1">
        {/* Header: Sender Name, Time, Pinned Badge, Edited Badge */}
        <div className="flex items-center gap-2">
          <Link
            to={`/user/${msg.sender?._id || msg.sender?.id}`}
            className="text-xs font-black text-[#173d32] hover:underline"
          >
            {msg.sender?.name || "User"}
          </Link>
          <span className="text-[10px] text-[#8a958f]">
            {msg.createdAt
              ? new Date(msg.createdAt).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })
              : ""}
          </span>
          {msg.edited && <span className="text-[9px] text-[#8a958f]">(edited)</span>}
          {msg.pinned && (
            <span className="flex items-center gap-1 rounded-md bg-[#e7e3fb] px-1.5 py-0.5 text-[9px] font-bold text-[#173d32]">
              <Pin size={10} /> pinned
            </span>
          )}
        </div>

        {/* Replying To snippet if applicable */}
        {msg.replyTo && (
          <div className="mt-1 flex items-center gap-1.5 rounded-lg bg-[#edf0eb] px-2 py-1 text-[11px] text-[#526159]">
            <CornerUpLeft size={12} />
            <span className="font-bold">{msg.replyTo.sender?.name}:</span>
            <span className="truncate">{msg.replyTo.text || "Attachment"}</span>
          </div>
        )}

        {/* Message Text or Inline Edit */}
        {isEditing ? (
          <div className="mt-1.5 flex max-w-xl gap-2">
            <input
              value={editText}
              onChange={(e) => setEditText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleSaveEdit();
                if (e.key === "Escape") setIsEditing(false);
              }}
              autoFocus
              className="min-w-0 flex-1 rounded-xl border border-[#173d32] bg-white px-3 py-1.5 text-xs outline-none"
            />
            <button
              onClick={handleSaveEdit}
              className="rounded-xl bg-[#173d32] px-3 py-1 text-xs font-bold text-white"
            >
              Save
            </button>
            <button
              onClick={() => setIsEditing(false)}
              className="rounded-xl border border-[#dce3dc] px-2 py-1 text-xs"
            >
              Cancel
            </button>
          </div>
        ) : (
          <div className="mt-1 text-sm leading-relaxed text-[#30483f]">
            {renderedContent}
          </div>
        )}

        {/* Attachments preview */}
        {msg.attachments && msg.attachments.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-2">
            {msg.attachments.map((att, i) => {
              const isImage = att.type?.startsWith("image/") || /\.(jpeg|jpg|png|gif|webp)$/i.test(att.url);
              if (isImage) {
                return (
                  <a
                    key={i}
                    href={att.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block overflow-hidden rounded-xl border border-[#dce3dc] shadow-sm transition hover:opacity-90"
                  >
                    <img
                      src={att.url}
                      alt={att.name || "Attachment"}
                      className="max-h-60 max-w-xs object-cover"
                    />
                  </a>
                );
              }
              return (
                <a
                  key={i}
                  href={att.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  download
                  className="flex items-center gap-2 rounded-xl border border-[#dce3dc] bg-white px-3 py-2 text-xs font-bold text-[#173d32] shadow-sm transition hover:bg-[#f8f9f6]"
                >
                  <FileText size={16} />
                  <span className="max-w-[180px] truncate">{att.name || "Document"}</span>
                  <Download size={14} className="text-[#718078]" />
                </a>
              );
            })}
          </div>
        )}

        {/* Emoji Reactions & Reply Count */}
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {/* Reaction chips */}
          {msg.reactions && msg.reactions.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {Object.entries(
                msg.reactions.reduce((acc, r) => {
                  acc[r.emoji] = (acc[r.emoji] || 0) + 1;
                  return acc;
                }, {})
              ).map(([emoji, count]) => (
                <button
                  key={emoji}
                  onClick={() => onReact(msg, emoji)}
                  className="flex items-center gap-1 rounded-full border border-[#dce3dc] bg-white px-2 py-0.5 text-xs shadow-xs hover:bg-[#f0f3ef]"
                >
                  <span>{emoji}</span>
                  <span className="text-[10px] font-bold text-[#718078]">{count}</span>
                </button>
              ))}
            </div>
          )}

          {/* Thread reply count badge */}
          {msg.replyCount > 0 && (
            <button
              onClick={onOpenThread}
              className="flex items-center gap-1 rounded-lg px-2 py-0.5 text-xs font-bold text-[#173d32] hover:bg-[#edf0eb]"
            >
              <MessageSquare size={13} />
              <span>
                {msg.replyCount} {msg.replyCount === 1 ? "reply" : "replies"}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Floating Action Menu on hover */}
      <div className="absolute right-2 top-2 hidden items-center gap-1 rounded-xl border border-[#dce3dc] bg-white p-1 shadow-md group-hover:flex">
        {["👍", "❤️", "😂"].map((emoji) => (
          <button
            key={emoji}
            onClick={() => onReact(msg, emoji)}
            className="rounded-lg p-1 text-xs hover:bg-[#f0f3ef]"
            title={`React with ${emoji}`}
          >
            {emoji}
          </button>
        ))}

        <button
          onClick={onReply}
          className="rounded-lg p-1.5 text-[#65726b] hover:bg-[#f0f3ef]"
          title="Reply"
        >
          <CornerUpLeft size={14} />
        </button>

        <button
          onClick={onOpenThread}
          className="rounded-lg p-1.5 text-[#65726b] hover:bg-[#f0f3ef]"
          title="Reply in thread"
        >
          <MessageSquare size={14} />
        </button>

        <button
          onClick={onCopy}
          className="rounded-lg p-1.5 text-[#65726b] hover:bg-[#f0f3ef]"
          title={isCopied ? "Copied!" : "Copy text"}
        >
          {isCopied ? <Check size={14} className="text-green-600" /> : <Copy size={14} />}
        </button>

        <button
          onClick={() => onPin(msg)}
          className={`rounded-lg p-1.5 hover:bg-[#f0f3ef] ${
            msg.pinned ? "text-[#173d32]" : "text-[#65726b]"
          }`}
          title={msg.pinned ? "Unpin message" : "Pin message"}
        >
          <Pin size={14} />
        </button>

        {isOwn && (
          <button
            onClick={() => setIsEditing(true)}
            className="rounded-lg p-1.5 text-[#65726b] hover:bg-[#f0f3ef]"
            title="Edit message"
          >
            <Pencil size={14} />
          </button>
        )}

        {(isOwn || canModerate) && (
          <button
            onClick={() => onDelete(msg)}
            className="rounded-lg p-1.5 text-[#8a5149] hover:bg-red-50"
            title="Delete message"
          >
            <Trash2 size={14} />
          </button>
        )}
      </div>
    </div>
  );
}