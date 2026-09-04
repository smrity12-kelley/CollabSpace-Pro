import { useEffect, useRef, useState } from "react";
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
} from "lucide-react";
import { useParams, Link } from "react-router-dom";
import api from "../services/api";
import { getSocket } from "../socket";
import { useAuth } from "../context";
import { Avatar, Card, Layout, Pill } from "../components";

export default function Workspace() {
  const { id } = useParams();
  const { user } = useAuth();

  const [workspace, setWorkspace] = useState(null);
  const [channels, setChannels] = useState([]);
  const [channel, setChannel] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [typing, setTyping] = useState(null);
  const [members, setMembers] = useState(false);
  const [newChannel, setNewChannel] = useState(false);

  const [channelForm, setChannelForm] = useState({
    name: "",
    description: "",
    type: "public",
  });

  const bottom = useRef(null);

  // Load workspace and channels
  useEffect(() => {
    let cancelled = false;

    async function loadWorkspace() {
      try {
        const workspaceResponse = await api.get(`/workspaces/${id}`);
        const channelsResponse = await api.get(`/channels/${id}`);

        if (cancelled) return;

        setWorkspace(workspaceResponse.data.workspace);

        const loadedChannels = channelsResponse.data.channels || [];
        setChannels(loadedChannels);

        if (loadedChannels.length > 0) {
          setChannel(loadedChannels[0]);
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

  // Load messages + socket listeners
  useEffect(() => {
    if (!channel?._id) {
      return undefined;
    }

    let active = true;
    const socket = getSocket();

    async function loadMessages() {
      try {
        const response = await api.get(
          `/messages/channel/${channel._id}`
        );

        if (active) {
          setMessages(response.data.messages || []);
        }
      } catch (error) {
        console.error("Failed to load messages:", error);
      }
    }

    loadMessages();

    socket.emit("channel:join", channel._id);

    const handleNewMessage = (message) => {
      if (!active) return;

      setMessages((current) => {
        if (current.some((item) => item._id === message._id)) {
          return current;
        }

        return [...current, message];
      });
    };

    const handleTyping = (data) => {
      if (!active) return;

      setTyping(data?.typing ? data.user : null);
    };

    socket.on("message:new", handleNewMessage);
    socket.on("typing", handleTyping);

    return () => {
      active = false;

      socket.emit("channel:leave", channel._id);
      socket.off("message:new", handleNewMessage);
      socket.off("typing", handleTyping);
    };
  }, [channel?._id]);

  // Scroll to latest message
  useEffect(() => {
    if (bottom.current) {
      bottom.current.scrollIntoView({
        behavior: "smooth",
      });
    }
  }, [messages]);

  async function sendMessage(event) {
    event?.preventDefault();

    const messageText = text.trim();

    if (!messageText || !channel?._id) {
      return;
    }

    try {
      const response = await api.post("/messages", {
        channelId: channel._id,
        text: messageText,
      });

      const newMessage = response.data.message;

      setMessages((current) => {
        if (current.some((item) => item._id === newMessage._id)) {
          return current;
        }

        return [...current, newMessage];
      });

      setText("");

      const socket = getSocket();

      socket.emit("message:broadcast", {
    message: newMessage,
  });
    } catch (error) {
      console.error("Failed to send message:", error);
    }
  }

  async function reactToMessage(message, emoji) {
    try {
      const response = await api.post(`/messages/${message._id}/reaction`, {
        emoji,
      });

      setMessages((current) =>
        current.map((item) =>
          item._id === message._id
            ? { ...item, reactions: response.data.reactions }
            : item
        )
      );
    } catch (error) {
      console.error("Failed to react to message:", error);
    }
  }

  async function createChannel(event) {
    event.preventDefault();

    if (!channelForm.name.trim()) {
      return;
    }

    try {
      const response = await api.post(`/channels/${id}`, {
        name: channelForm.name.trim(),
        description: channelForm.description.trim(),
        type: channelForm.type,
      });

      const createdChannel =
        response.data.channel || response.data;

      setChannels((current) => [...current, createdChannel]);
      setChannel(createdChannel);

      setChannelForm({
        name: "",
        description: "",
        type: "public",
      });

      setNewChannel(false);
    } catch (error) {
      console.error("Failed to create channel:", error);
    }
  }

  async function editMessage(message, nextText) {
    try {
      const response = await api.put(`/messages/${message._id}`, {
        text: nextText,
      });
      setMessages((current) =>
        current.map((item) =>
          item._id === message._id ? { ...item, ...response.data.message } : item
        )
      );
    } catch (error) {
      console.error("Failed to edit message:", error);
    }
  }

  async function deleteMessage(message) {
    try {
      await api.delete(`/messages/${message._id}`);
      setMessages((current) =>
        current.filter((item) => item._id !== message._id)
      );
    } catch (error) {
      console.error("Failed to delete message:", error);
    }
  }

  async function togglePin(message) {
    try {
      const response = await api.post(`/messages/${message._id}/pin`);
      setMessages((current) =>
        current.map((item) =>
          item._id === message._id
            ? { ...item, pinned: response.data.pinned }
            : item
        )
      );
    } catch (error) {
      console.error("Failed to update message pin:", error);
    }
  }

  if (!workspace) {
    return (
      <Layout>
        <div className="flex min-h-[70vh] items-center justify-center">
          <div className="text-sm text-[#65726b]">
            Loading workspace...
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="flex h-[calc(100vh-80px)] min-h-[650px] overflow-hidden rounded-[28px] border border-[#dce3dc] bg-[#f8f7f2] shadow-sm">
        {/* Sidebar */}
        <aside className="hidden w-[280px] flex-shrink-0 border-r border-[#dce3dc] bg-[#edf0eb] md:flex md:flex-col">
          <div className="border-b border-[#dce3dc] p-5">
            <div className="flex items-center justify-between">
              <div className="min-w-0">
                <h2 className="truncate text-lg font-black text-[#173d32]">
                  {workspace.name}
                </h2>

                <p className="mt-1 truncate text-xs text-[#718078]">
                  {workspace.description || "Team workspace"}
                </p>
              </div>

              <button
                className="rounded-xl p-2 hover:bg-white"
                title="Workspace options"
              >
                <MoreHorizontal size={18} />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-xs font-black uppercase tracking-wider text-[#718078]">
                Channels
              </p>

              <button
                onClick={() => setNewChannel(true)}
                className="rounded-lg p-1.5 hover:bg-white"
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
                    onClick={() => setChannel(item)}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition ${
                      active
                        ? "bg-[#173d32] font-bold text-white"
                        : "text-[#526159] hover:bg-white"
                    }`}
                  >
                    {item.type === "private" ? (
                      <Lock size={15} />
                    ) : (
                      <Hash size={16} />
                    )}

                    <span className="truncate">
                      {item.name}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-8">
              <p className="mb-3 text-xs font-black uppercase tracking-wider text-[#718078]">
                Workspace
              </p>

              <div className="space-y-1">
                <Link
                  to={`/workspace/${id}/members`}
                  className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-[#526159] hover:bg-white"
                >
                  <Users size={16} />
                  Members
                </Link>

                <Link
                  to={`/workspace/${id}/analytics`}
                  className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-[#526159] hover:bg-white"
                >
                  <Check size={16} />
                  Analytics
                </Link>
              </div>
            </div>
          </div>

          <div className="border-t border-[#dce3dc] p-4">
            <div className="flex items-center gap-3">
              <Avatar user={user} size={40} online />

              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-[#173d32]">
                  {user?.name || "You"}
                </p>

                <p className="truncate text-xs text-[#718078]">
                  {user?.username
                    ? `@${user.username}`
                    : "Online"}
                </p>
              </div>

              <Pill>Online</Pill>
            </div>
          </div>
        </aside>

        {/* Main */}
        <main className="flex min-w-0 flex-1 flex-col">
          {/* Header */}
          <header className="flex items-center justify-between border-b border-[#dce3dc] bg-white px-5 py-4">
            <div className="flex min-w-0 items-center gap-3">
              {channel?.type === "private" ? (
                <Lock size={18} className="text-[#65726b]" />
              ) : (
                <Hash size={19} className="text-[#65726b]" />
              )}

              <div className="min-w-0">
                <h1 className="truncate text-lg font-black text-[#173d32]">
                  {channel?.name || "Select a channel"}
                </h1>

                {channel?.description && (
                  <p className="truncate text-xs text-[#7b877f]">
                    {channel.description}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                className="rounded-xl p-2.5 hover:bg-[#f0f3ef]"
                title="Search"
              >
                <Search size={18} />
              </button>

              <button
                onClick={() => setMembers((value) => !value)}
                className="rounded-xl p-2.5 hover:bg-[#f0f3ef]"
                title="Members"
              >
                <Users size={18} />
              </button>

              <button
                className="rounded-xl p-2.5 hover:bg-[#f0f3ef]"
                title="More"
              >
                <MoreHorizontal size={18} />
              </button>
            </div>
          </header>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-5 py-6">
            {messages.length === 0 ? (
              <div className="flex h-full min-h-[300px] items-center justify-center">
                <div className="text-center">
                  <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#e8ddd9] text-[#173d32]">
                    <MessageSquare size={25} />
                  </div>

                  <h3 className="text-lg font-black text-[#173d32]">
                    Welcome to #{channel?.name}
                  </h3>

                  <p className="mt-1 text-sm text-[#78847d]">
                    Start the conversation with your team.
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-5">
                {messages.map((message) => (
                  <Message
                    key={message._id}
                    m={message}
                    mine={message.sender?._id === user?._id}
                    onReact={reactToMessage}
                    onEdit={editMessage}
                    onDelete={deleteMessage}
                    onPin={togglePin}
                  />
                ))}

                {typing && (
                  <div className="text-xs italic text-[#7c8881]">
                    {typing.name || "Someone"} is typing...
                  </div>
                )}

                <div ref={bottom} />
              </div>
            )}
          </div>

          {/* Composer */}
          <div className="border-t border-[#dce3dc] bg-white p-4">
            <form onSubmit={sendMessage}>
              <div className="rounded-2xl border border-[#d8dfd9] bg-[#f8f9f6] p-2">
                <div className="flex items-end gap-2">
                  <button
                    type="button"
                    className="rounded-xl p-2.5 text-[#66736b] hover:bg-white"
                    title="Attach file"
                  >
                    <Paperclip size={18} />
                  </button>

                  <textarea
                    value={text}
                    onChange={(event) => {
                      setText(event.target.value);

                      if (channel?._id) {
                        getSocket().emit("typing", {
                          channelId: channel._id,
                          typing: event.target.value.length > 0,
                        });
                      }
                    }}
                    onKeyDown={(event) => {
                      if (
                        event.key === "Enter" &&
                        !event.shiftKey
                      ) {
                        event.preventDefault();
                        sendMessage(event);
                      }
                    }}
                    placeholder={`Message #${channel?.name || "channel"}`}
                    rows={1}
                    className="max-h-32 min-h-[42px] flex-1 resize-none bg-transparent px-2 py-2.5 text-sm outline-none placeholder:text-[#9aa49e]"
                  />

                  <button
                    type="button"
                    className="rounded-xl p-2.5 text-[#66736b] hover:bg-white"
                    title="Emoji"
                  >
                    <Smile size={18} />
                  </button>

                  <button
                    type="submit"
                    disabled={!text.trim()}
                    className="rounded-xl bg-[#173d32] p-2.5 text-white transition hover:bg-[#245747] disabled:cursor-not-allowed disabled:opacity-40"
                    title="Send message"
                  >
                    <Send size={18} />
                  </button>
                </div>
              </div>

              <div className="mt-2 flex items-center justify-between px-1">
                <span className="text-[11px] text-[#9aa49e]">
                  Press Enter to send • Shift + Enter for new line
                </span>

                <span className="text-[11px] text-[#9aa49e]">
                  {messages.length} messages
                </span>
              </div>
            </form>
          </div>
        </main>

        {/* Members panel */}
        {members && (
          <aside className="hidden w-[270px] flex-shrink-0 border-l border-[#dce3dc] bg-white lg:block">
            <div className="border-b border-[#dce3dc] p-5">
              <div className="flex items-center justify-between">
                <h3 className="font-black text-[#173d32]">
                  Members
                </h3>

                <button
                  onClick={() => setMembers(false)}
                  className="rounded-lg p-1.5 hover:bg-[#f0f3ef]"
                >
                  <ChevronRight size={18} />
                </button>
              </div>

              <p className="mt-1 text-xs text-[#7b877f]">
                People in this workspace
              </p>
            </div>

            <div className="p-4">
              {(workspace.members || []).map((member) => {
                const memberUser = member.user || member;

                return (
                  <div
                    key={member._id || memberUser._id}
                    className="flex items-center gap-3 rounded-xl p-3 hover:bg-[#f5f6f3]"
                  >
                    <Avatar
                      user={memberUser}
                      size={38}
                      online={memberUser?.status === "online"}
                    />

                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-[#173d32]">
                        {memberUser?.name || "Member"}
                      </p>

                      <p className="truncate text-xs text-[#7b877f]">
                        {memberUser?.jobTitle ||
                          member.role ||
                          "Member"}
                      </p>
                    </div>
                  </div>
                );
              })}

              {(workspace.members || []).length === 0 && (
                <p className="py-8 text-center text-sm text-[#7b877f]">
                  No members found.
                </p>
              )}
            </div>
          </aside>
        )}
      </div>

      {/* Create Channel Modal */}
      {newChannel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4">
          <div className="w-full max-w-md rounded-[26px] bg-white p-6 shadow-2xl">
            <div className="mb-5 flex items-start justify-between">
              <div>
                <h2 className="text-xl font-black text-[#173d32]">
                  Create channel
                </h2>

                <p className="mt-1 text-sm text-[#7b877f]">
                  Create a new space for your team.
                </p>
              </div>

              <button
                onClick={() => setNewChannel(false)}
                className="rounded-xl p-2 hover:bg-[#f0f3ef]"
              >
                ✕
              </button>
            </div>

            <form onSubmit={createChannel} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-sm font-bold text-[#30483f]">
                  Channel name
                </label>

                <input
                  value={channelForm.name}
                  onChange={(event) =>
                    setChannelForm((current) => ({
                      ...current,
                      name: event.target.value,
                    }))
                  }
                  placeholder="e.g. development"
                  className="w-full rounded-xl border border-[#d8dfd9] px-4 py-3 text-sm outline-none focus:border-[#173d32]"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-bold text-[#30483f]">
                  Description
                </label>

                <textarea
                  value={channelForm.description}
                  onChange={(event) =>
                    setChannelForm((current) => ({
                      ...current,
                      description: event.target.value,
                    }))
                  }
                  placeholder="What is this channel for?"
                  rows={3}
                  className="w-full resize-none rounded-xl border border-[#d8dfd9] px-4 py-3 text-sm outline-none focus:border-[#173d32]"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-bold text-[#30483f]">
                  Channel type
                </label>

                <select
                  value={channelForm.type}
                  onChange={(event) =>
                    setChannelForm((current) => ({
                      ...current,
                      type: event.target.value,
                    }))
                  }
                  className="w-full rounded-xl border border-[#d8dfd9] bg-white px-4 py-3 text-sm outline-none focus:border-[#173d32]"
                >
                  <option value="public">
                    Public
                  </option>

                  <option value="private">
                    Private
                  </option>
                </select>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setNewChannel(false)}
                  className="flex-1 rounded-xl border border-[#d8dfd9] px-4 py-3 text-sm font-bold text-[#526159] hover:bg-[#f5f6f3]"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="flex-1 rounded-xl bg-[#173d32] px-4 py-3 text-sm font-bold text-white hover:bg-[#245747]"
                >
                  Create channel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
}

function Message({ m, mine, onReact, onEdit, onDelete, onPin }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(m.text);

  function saveEdit() {
    const nextText = draft.trim();
    if (!nextText || nextText === m.text) {
      setEditing(false);
      return;
    }
    onEdit(m, nextText);
    setEditing(false);
  }

  return (
    <div className="group flex gap-3">
      <Avatar
        user={m.sender}
        size={42}
        online={m.sender?.status === "online"}
      />

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <b className="text-sm text-[#173d32]">
            {mine ? "You" : m.sender?.name || "User"}
          </b>

          <span className="text-xs text-[#8a958f]">
            {m.createdAt
              ? new Date(m.createdAt).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })
              : ""}
          </span>

          {m.edited && (
            <span className="text-[10px] text-gray-400">
              edited
            </span>
          )}
        </div>

        {editing ? (
          <div className="mt-1 flex max-w-2xl gap-2">
            <input
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") saveEdit();
                if (event.key === "Escape") setEditing(false);
              }}
              autoFocus
              className="min-w-0 flex-1 rounded-xl border border-[#cbd7ce] px-3 py-2 text-sm outline-none focus:border-[#173d32]"
            />
            <button onClick={saveEdit} className="rounded-xl bg-[#173d32] px-3 text-xs font-bold text-white">
              Save
            </button>
          </div>
        ) : (
          <div className="mt-1 max-w-2xl rounded-2xl rounded-tl-md bg-[#f0f3ef] px-4 py-3 text-sm leading-6 text-[#34453e]">
            {m.text}
          </div>
        )}

        <div className="mt-1 flex flex-wrap items-center gap-1">
          {["👍", "❤️", "😂", "🎉"].map((emoji) => (
            <button
              key={emoji}
              onClick={() => onReact(m, emoji)}
              className="rounded-full bg-white px-2 py-1 text-xs shadow-sm hover:bg-[#f3f4f1]"
            >
              {emoji}
            </button>
          ))}

          {m.pinned && (
            <span className="px-2 py-1 text-xs text-[#65726b]">
              <Pin size={12} className="mr-1 inline" />
              pinned
            </span>
          )}

          <button
            onClick={() => onPin(m)}
            className="rounded-full bg-white px-2 py-1 text-xs text-[#65726b] shadow-sm hover:bg-[#f3f4f1]"
            title={m.pinned ? "Unpin message" : "Pin message"}
          >
            <Pin size={12} />
          </button>

          {mine && !editing && (
            <>
              <button
                onClick={() => setEditing(true)}
                className="rounded-full bg-white px-2 py-1 text-xs text-[#65726b] shadow-sm hover:bg-[#f3f4f1]"
                title="Edit message"
              >
                <Pencil size={12} />
              </button>
              <button
                onClick={() => onDelete(m)}
                className="rounded-full bg-white px-2 py-1 text-xs text-[#8a5149] shadow-sm hover:bg-[#f8ece9]"
                title="Delete message"
              >
                <Trash2 size={12} />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

