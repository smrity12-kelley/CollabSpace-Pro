import { useEffect, useRef, useState, useMemo } from "react";
import {
  MessageCircle,
  Send,
  Search,
  Paperclip,
  Smile,
  Check,
  CheckCheck,
  MoreVertical,
  X,
  FileText,
  Download,
  Copy,
  Pencil,
  Trash2,
  CornerUpLeft,
  ChevronLeft,
  UserPlus,
} from "lucide-react";
import { useParams, useNavigate, Link } from "react-router-dom";
import api from "../services/api";
import { getSocket } from "../socket";
import { useAuth } from "../context";
import { Avatar, Card, Layout, Pill } from "../components";

export default function Messages() {
  const { conversationId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [conversations, setConversations] = useState([]);
  const [activeConversation, setActiveConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [typing, setTyping] = useState(null);
  const [attachments, setAttachments] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [replyTarget, setReplyTarget] = useState(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [copiedId, setCopiedId] = useState(null);
  const [newDmModal, setNewDmModal] = useState(false);
  const [directoryUsers, setDirectoryUsers] = useState([]);

  const messagesBottomRef = useRef(null);
  const fileInputRef = useRef(null);

  // Load all user conversations
  useEffect(() => {
    let active = true;

    async function loadConversations() {
      try {
        const res = await api.get("/conversations");
        if (!active) return;
        const list = res.data.conversations || [];
        setConversations(list);

        if (conversationId) {
          const found = list.find((c) => c._id === conversationId);
          if (found) {
            setActiveConversation(found);
          } else {
            // Fetch single conversation directly
            try {
              const singleRes = await api.get(`/conversations/${conversationId}`);
              if (active) setActiveConversation(singleRes.data.conversation);
            } catch {
              navigate("/messages");
            }
          }
        }
      } catch (err) {
        console.error("Failed to load conversations:", err);
      }
    }

    loadConversations();

    return () => {
      active = false;
    };
  }, [conversationId, navigate]);

  // Load messages & setup socket listeners for active conversation
  useEffect(() => {
    if (!activeConversation?._id) return;

    let active = true;
    const socket = getSocket();

    async function loadMessages() {
      try {
        const res = await api.get(`/messages/conversation/${activeConversation._id}`);
        if (active) {
          setMessages(res.data.messages || []);
          // Zero out unread count in conversations state
          setConversations((prev) =>
            prev.map((c) =>
              c._id === activeConversation._id ? { ...c, unreadCount: 0 } : c
            )
          );
        }
      } catch (err) {
        console.error("Failed to load messages:", err);
      }
    }

    loadMessages();
    socket.emit("conversation:join", activeConversation._id);

    const handleNewMessage = (msg) => {
      if (!active) return;
      const convId = msg.conversation?._id || msg.conversation;
      if (convId === activeConversation._id) {
        setMessages((current) => {
          if (current.some((m) => m._id === msg._id)) return current;
          return [...current, msg];
        });

        // Update last message in list
        setConversations((prev) =>
          prev.map((c) =>
            c._id === activeConversation._id
              ? { ...c, lastMessage: msg, unreadCount: 0 }
              : c
          )
        );
      }
    };

    const handleUpdatedMessage = (updated) => {
      if (!active) return;
      setMessages((current) =>
        current.map((item) => (item._id === updated._id ? { ...item, ...updated } : item))
      );
    };

    const handleDeletedMessage = ({ messageId }) => {
      if (!active) return;
      setMessages((current) => current.filter((item) => item._id !== messageId));
    };

    const handleTyping = (data) => {
      if (!active) return;
      if (data.conversationId === activeConversation._id) {
        setTyping(data.typing ? data.user : null);
      }
    };

    const handleConversationRead = ({ conversationId: cId, readBy }) => {
      if (!active) return;
      if (cId === activeConversation._id) {
        setMessages((current) =>
          current.map((m) => {
            const currentReadBy = m.readBy || [];
            if (!currentReadBy.includes(readBy)) {
              return { ...m, readBy: [...currentReadBy, readBy] };
            }
            return m;
          })
        );
      }
    };

    socket.on("message:new", handleNewMessage);
    socket.on("message:updated", handleUpdatedMessage);
    socket.on("message:deleted", handleDeletedMessage);
    socket.on("typing", handleTyping);
    socket.on("conversation:read", handleConversationRead);

    return () => {
      active = false;
      socket.emit("conversation:leave", activeConversation._id);
      socket.off("message:new", handleNewMessage);
      socket.off("message:updated", handleUpdatedMessage);
      socket.off("message:deleted", handleDeletedMessage);
      socket.off("typing", handleTyping);
      socket.off("conversation:read", handleConversationRead);
    };
  }, [activeConversation?._id]);

  // Scroll to bottom on new messages
  useEffect(() => {
    messagesBottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Find other participant in conversation
  const otherMember = useMemo(() => {
    if (!activeConversation || !user) return null;
    return activeConversation.members?.find((m) => {
      const mId = m._id || m.id;
      const uId = user._id || user.id;
      return String(mId) !== String(uId);
    });
  }, [activeConversation, user]);

  // Filter conversations list by search
  const filteredConversations = useMemo(() => {
    if (!searchQuery.trim()) return conversations;
    const query = searchQuery.toLowerCase();
    return conversations.filter((conv) => {
      const other = conv.members?.find((m) => {
        const mId = m._id || m.id;
        const uId = user._id || user.id;
        return String(mId) !== String(uId);
      });
      return (
        other?.name?.toLowerCase().includes(query) ||
        other?.username?.toLowerCase().includes(query) ||
        conv.lastMessage?.text?.toLowerCase().includes(query)
      );
    });
  }, [conversations, searchQuery, user]);

  // Send Direct Message
  async function sendMessage(e) {
    e?.preventDefault();
    const content = text.trim();
    if ((!content && attachments.length === 0) || !activeConversation?._id) return;

    try {
      const payload = {
        conversationId: activeConversation._id,
        text: content,
        attachments,
        replyTo: replyTarget?._id || null,
      };

      const res = await api.post("/messages", payload);
      const newMsg = res.data.message;

      setMessages((prev) => {
        if (prev.some((m) => m._id === newMsg._id)) return prev;
        return [...prev, newMsg];
      });

      // Update conversations list last message
      setConversations((prev) =>
        prev.map((c) =>
          c._id === activeConversation._id ? { ...c, lastMessage: newMsg } : c
        )
      );

      setText("");
      setAttachments([]);
      setReplyTarget(null);
      setShowEmojiPicker(false);

      getSocket().emit("typing", {
        conversationId: activeConversation._id,
        typing: false,
      });
    } catch (err) {
      console.error("Failed to send direct message:", err);
    }
  }

  // File Upload in DM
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
      console.error("Upload failed:", err);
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
      setMessages((prev) =>
        prev.map((m) => (m._id === msg._id ? { ...m, reactions: res.data.reactions } : m))
      );
    } catch (err) {
      console.error("Failed to react:", err);
    }
  }

  // Edit Message
  async function editMessage(msg, newText) {
    try {
      const res = await api.put(`/messages/${msg._id}`, { text: newText });
      setMessages((prev) =>
        prev.map((m) => (m._id === msg._id ? { ...m, ...res.data.message } : m))
      );
    } catch (err) {
      console.error("Failed to edit:", err);
    }
  }

  // Delete Message
  async function deleteMessage(msg) {
    if (!window.confirm("Delete this message?")) return;
    try {
      await api.delete(`/messages/${msg._id}`);
      setMessages((prev) => prev.filter((m) => m._id !== msg._id));
    } catch (err) {
      console.error("Failed to delete message:", err);
    }
  }

  // Copy Message
  function copyMessage(msg) {
    navigator.clipboard.writeText(msg.text || "");
    setCopiedId(msg._id);
    setTimeout(() => setCopiedId(null), 2000);
  }

  // Open New DM picker
  async function openNewDmModal() {
    setNewDmModal(true);
    try {
      const res = await api.get("/users/directory");
      setDirectoryUsers(res.data.users || []);
    } catch (err) {
      console.error("Failed to load directory:", err);
    }
  }

  // Start DM with specific user
  async function startDmWithUser(targetUserId) {
    try {
      const res = await api.post("/conversations", { userId: targetUserId });
      const conversation = res.data.conversation;
      setNewDmModal(false);

      setConversations((prev) => {
        if (prev.some((c) => c._id === conversation._id)) return prev;
        return [conversation, ...prev];
      });

      setActiveConversation(conversation);
      navigate(`/messages/${conversation._id}`);
    } catch (err) {
      console.error("Failed to start conversation:", err);
    }
  }

  return (
    <Layout>
      <div className="mx-auto max-w-[1480px] px-2 py-3 sm:px-4 sm:py-5">
        <div className="flex h-[calc(100vh-100px)] min-h-[650px] overflow-hidden rounded-[28px] border border-[#dce3dc] bg-[#f8f7f2] shadow-sm">
          {/* Conversation List Sidebar */}
          <aside
            className={`w-full flex-shrink-0 flex-col border-r border-[#dce3dc] bg-white md:flex md:w-[320px] lg:w-[360px] ${
              activeConversation ? "hidden md:flex" : "flex"
            }`}
          >
            {/* Sidebar Header */}
            <div className="border-b border-[#edf0ec] p-4 sm:p-5">
              <div className="flex items-center justify-between">
                <div>
                  <h1 className="text-xl font-black text-[#173d32]">Direct Messages</h1>
                  <p className="mt-0.5 text-xs text-[#718078]">
                    {conversations.length} {conversations.length === 1 ? "conversation" : "conversations"}
                  </p>
                </div>
                <button
                  onClick={openNewDmModal}
                  className="rounded-xl bg-[#173d32] p-2 text-white transition hover:bg-[#205746]"
                  title="New conversation"
                >
                  <UserPlus size={17} />
                </button>
              </div>

              {/* Search Bar */}
              <div className="mt-3.5 flex items-center gap-2 rounded-xl border border-[#dce3dc] bg-[#f8f9f6] px-3 py-2 text-xs">
                <Search size={15} className="text-[#8a958f]" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search conversations..."
                  className="w-full bg-transparent outline-none placeholder:text-[#9aa49e]"
                />
                {searchQuery && (
                  <button onClick={() => setSearchQuery("")} className="text-[#8a958f]">
                    <X size={13} />
                  </button>
                )}
              </div>
            </div>

            {/* Conversations List */}
            <div className="flex-1 overflow-y-auto">
              {filteredConversations.length === 0 ? (
                <div className="p-8 text-center text-xs text-[#8a958f]">
                  <MessageCircle size={24} className="mx-auto mb-2 text-[#b0beba]" />
                  <p className="font-bold">No conversations found</p>
                  <p className="mt-1">Start a chat with a team member using the button above.</p>
                </div>
              ) : (
                filteredConversations.map((conv) => {
                  const other = conv.members?.find((m) => {
                    const mId = m._id || m.id;
                    const uId = user._id || user.id;
                    return String(mId) !== String(uId);
                  });
                  const isSelected = activeConversation?._id === conv._id;

                  return (
                    <button
                      key={conv._id}
                      onClick={() => {
                        setActiveConversation(conv);
                        navigate(`/messages/${conv._id}`);
                      }}
                      className={`flex w-full items-start gap-3 border-b border-[#edf0ec] p-4 text-left transition ${
                        isSelected
                          ? "bg-[#edf0eb]"
                          : "hover:bg-[#f8f9f6]"
                      }`}
                    >
                      <Avatar
                        user={other}
                        size={42}
                        online={other?.status === "online"}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between">
                          <span className="truncate text-xs font-black text-[#173d32]">
                            {other?.name || "Teammate"}
                          </span>
                          {conv.lastMessage?.createdAt && (
                            <span className="text-[10px] text-[#8a958f]">
                              {new Date(conv.lastMessage.createdAt).toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 truncate text-[11px] text-[#718078]">
                          {conv.lastMessage?.text || "Started a conversation"}
                        </p>
                      </div>
                      {conv.unreadCount > 0 && (
                        <span className="grid h-4 min-w-4 place-items-center rounded-full bg-[#173d32] px-1 text-[9px] font-bold text-white">
                          {conv.unreadCount}
                        </span>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </aside>

          {/* Active Conversation Chat Area */}
          <main
            className={`flex min-w-0 flex-1 flex-col bg-[#fcfdf9] ${
              !activeConversation ? "hidden md:flex" : "flex"
            }`}
          >
            {activeConversation ? (
              <>
                {/* Chat Header */}
                <header className="flex h-[68px] items-center justify-between border-b border-[#dce3dc] bg-white px-4 sm:px-6">
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => {
                        setActiveConversation(null);
                        navigate("/messages");
                      }}
                      className="rounded-xl p-1.5 text-[#718078] hover:bg-[#f0f3ef] md:hidden"
                    >
                      <ChevronLeft size={20} />
                    </button>

                    <Link
                      to={`/user/${otherMember?._id || otherMember?.id}`}
                      className="flex items-center gap-3 transition hover:opacity-90"
                    >
                      <Avatar
                        user={otherMember}
                        size={40}
                        online={otherMember?.status === "online"}
                      />
                      <div>
                        <div className="flex items-center gap-2">
                          <h2 className="text-sm font-black text-[#173d32] sm:text-base">
                            {otherMember?.name || "Direct Message"}
                          </h2>
                          <span className="text-xs text-[#8a958f]">
                            @{otherMember?.username || "user"}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#718078]">
                          {otherMember?.status === "online"
                            ? "Active now"
                            : otherMember?.lastSeen
                            ? `Last seen ${new Date(otherMember.lastSeen).toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}`
                            : "Offline"}
                        </p>
                      </div>
                    </Link>
                  </div>

                  <Link
                    to={`/user/${otherMember?._id || otherMember?.id}`}
                    className="rounded-xl border border-[#dce3dc] px-3 py-1.5 text-xs font-bold text-[#173d32] transition hover:bg-[#f0f3ef]"
                  >
                    View profile
                  </Link>
                </header>

                {/* Messages Feed */}
                <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-6">
                  {messages.length === 0 ? (
                    <div className="flex h-full flex-col items-center justify-center text-center">
                      <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#e8ddd9] text-[#173d32]">
                        <MessageCircle size={24} />
                      </div>
                      <h3 className="text-lg font-black text-[#173d32]">
                        Direct message with {otherMember?.name}
                      </h3>
                      <p className="mt-1 max-w-sm text-xs text-[#78847d]">
                        Messages here are private between the two of you. Say hello!
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {messages.map((msg) => {
                        const isOwn =
                          String(msg.sender?._id || msg.sender?.id) ===
                          String(user?._id || user?.id);

                        return (
                          <DmMessageBubble
                            key={msg._id}
                            msg={msg}
                            isOwn={isOwn}
                            onReact={reactToMessage}
                            onEdit={editMessage}
                            onDelete={deleteMessage}
                            onReply={() => setReplyTarget(msg)}
                            onCopy={() => copyMessage(msg)}
                            isCopied={copiedId === msg._id}
                          />
                        );
                      })}

                      {typing && (
                        <div className="flex items-center gap-2 text-xs italic text-[#7c8881]">
                          <span className="h-1.5 w-1.5 animate-ping rounded-full bg-[#173d32]" />
                          <span>{typing.name || "Teammate"} is typing...</span>
                        </div>
                      )}

                      <div ref={messagesBottomRef} />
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
                            if (activeConversation?._id) {
                              getSocket().emit("typing", {
                                conversationId: activeConversation._id,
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
                          placeholder={`Message ${otherMember?.name || "teammate"}...`}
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
                              {["👍", "❤️", "😂", "🎉", "🚀", "🔥"].map((emoji) => (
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
                  </form>
                </div>
              </>
            ) : (
              <div className="flex h-full flex-col items-center justify-center p-8 text-center">
                <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-3xl bg-[#edf0eb] text-[#173d32]">
                  <MessageCircle size={30} />
                </div>
                <h2 className="text-xl font-black text-[#173d32]">Your Direct Messages</h2>
                <p className="mt-1 max-w-sm text-xs leading-relaxed text-[#718078]">
                  Select an existing conversation from the list or start a new conversation with any teammate.
                </p>
                <button
                  onClick={openNewDmModal}
                  className="mt-4 rounded-xl bg-[#173d32] px-4 py-2.5 text-xs font-black text-white hover:bg-[#205746]"
                >
                  Start Conversation
                </button>
              </div>
            )}
          </main>
        </div>
      </div>

      {/* Modal: New DM Picker */}
      {newDmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-[26px] bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-xl font-black text-[#173d32]">New Direct Message</h2>
              <button
                onClick={() => setNewDmModal(false)}
                className="rounded-xl p-2 hover:bg-[#f0f3ef]"
              >
                <X size={18} />
              </button>
            </div>

            <p className="mb-4 text-xs text-[#718078]">
              Select a team member to start a one-to-one conversation.
            </p>

            <div className="max-h-80 space-y-2 overflow-y-auto">
              {directoryUsers.map((u) => (
                <button
                  key={u._id}
                  onClick={() => startDmWithUser(u._id)}
                  className="flex w-full items-center gap-3 rounded-xl p-3 text-left transition hover:bg-[#f5f6f3]"
                >
                  <Avatar user={u} size={40} online={u.status === "online"} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-[#173d32]">{u.name}</p>
                    <p className="truncate text-xs text-[#718078]">
                      @{u.username} • {u.jobTitle || "Team member"}
                    </p>
                  </div>
                </button>
              ))}

              {directoryUsers.length === 0 && (
                <p className="py-6 text-center text-xs text-[#8a958f]">Loading teammates...</p>
              )}
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}

// Subcomponent: DmMessageBubble
function DmMessageBubble({
  msg,
  isOwn,
  onReact,
  onEdit,
  onDelete,
  onReply,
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

  const isRead = msg.readBy && msg.readBy.length > 0;

  return (
    <div
      className={`group relative flex items-start gap-2.5 ${
        isOwn ? "flex-row-reverse" : "flex-row"
      }`}
    >
      <Link to={`/user/${msg.sender?._id || msg.sender?.id}`}>
        <Avatar user={msg.sender} size={34} online={msg.sender?.status === "online"} />
      </Link>

      <div className={`min-w-0 max-w-[75%] ${isOwn ? "items-end" : "items-start"}`}>
        {/* Reply reference snippet */}
        {msg.replyTo && (
          <div
            className={`mb-1 flex items-center gap-1.5 rounded-lg bg-[#edf0eb] px-2 py-1 text-[11px] text-[#526159] ${
              isOwn ? "ml-auto" : ""
            }`}
          >
            <CornerUpLeft size={11} />
            <span className="font-bold">{msg.replyTo.sender?.name}:</span>
            <span className="truncate">{msg.replyTo.text || "Attachment"}</span>
          </div>
        )}

        {/* Message Bubble */}
        {isEditing ? (
          <div className="flex gap-2">
            <input
              value={editText}
              onChange={(e) => setEditText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleSaveEdit();
                if (e.key === "Escape") setIsEditing(false);
              }}
              autoFocus
              className="rounded-xl border border-[#173d32] bg-white px-3 py-1.5 text-xs outline-none"
            />
            <button
              onClick={handleSaveEdit}
              className="rounded-xl bg-[#173d32] px-2.5 py-1 text-xs font-bold text-white"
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
          <div
            className={`rounded-2xl px-4 py-2.5 text-sm leading-relaxed shadow-xs ${
              isOwn
                ? "rounded-tr-xs bg-[#173d32] text-white"
                : "rounded-tl-xs bg-[#edf0eb] text-[#30483f]"
            }`}
          >
            {msg.text}
          </div>
        )}

        {/* Attachments preview */}
        {msg.attachments && msg.attachments.length > 0 && (
          <div className="mt-1.5 flex flex-wrap gap-2">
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
                      className="max-h-52 max-w-xs object-cover"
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
                  className="flex items-center gap-2 rounded-xl border border-[#dce3dc] bg-white px-3 py-1.5 text-xs font-bold text-[#173d32] shadow-sm transition hover:bg-[#f8f9f6]"
                >
                  <FileText size={14} />
                  <span className="max-w-[160px] truncate">{att.name || "Document"}</span>
                  <Download size={13} className="text-[#718078]" />
                </a>
              );
            })}
          </div>
        )}

        {/* Timestamp, Edited, Read Status, Reactions */}
        <div
          className={`mt-1 flex items-center gap-1.5 text-[10px] text-[#8a958f] ${
            isOwn ? "justify-end" : "justify-start"
          }`}
        >
          <span>
            {msg.createdAt
              ? new Date(msg.createdAt).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })
              : ""}
          </span>
          {msg.edited && <span>(edited)</span>}
          {isOwn && (
            <span title={isRead ? "Read" : "Delivered"}>
              {isRead ? <CheckCheck size={13} className="text-[#39705c]" /> : <Check size={13} />}
            </span>
          )}
        </div>

        {/* Emoji Reactions */}
        {msg.reactions && msg.reactions.length > 0 && (
          <div className="mt-1 flex flex-wrap gap-1">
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
      </div>

      {/* Floating Action Menu on hover */}
      <div
        className={`absolute top-0 hidden items-center gap-1 rounded-xl border border-[#dce3dc] bg-white p-1 shadow-md group-hover:flex ${
          isOwn ? "left-0 -translate-x-full" : "right-0 translate-x-full"
        }`}
      >
        {["👍", "❤️", "😂"].map((emoji) => (
          <button
            key={emoji}
            onClick={() => onReact(msg, emoji)}
            className="rounded-lg p-1 text-xs hover:bg-[#f0f3ef]"
          >
            {emoji}
          </button>
        ))}

        <button
          onClick={onReply}
          className="rounded-lg p-1 text-[#65726b] hover:bg-[#f0f3ef]"
          title="Reply"
        >
          <CornerUpLeft size={13} />
        </button>

        <button
          onClick={onCopy}
          className="rounded-lg p-1 text-[#65726b] hover:bg-[#f0f3ef]"
          title={isCopied ? "Copied!" : "Copy"}
        >
          {isCopied ? <Check size={13} className="text-green-600" /> : <Copy size={13} />}
        </button>

        {isOwn && (
          <>
            <button
              onClick={() => setIsEditing(true)}
              className="rounded-lg p-1 text-[#65726b] hover:bg-[#f0f3ef]"
              title="Edit"
            >
              <Pencil size={13} />
            </button>
            <button
              onClick={() => onDelete(msg)}
              className="rounded-lg p-1 text-[#8a5149] hover:bg-red-50"
              title="Delete"
            >
              <Trash2 size={13} />
            </button>
          </>
        )}
      </div>
    </div>
  );
}