import { useEffect, useState, useMemo } from "react";
import {
  Bell,
  Check,
  Trash2,
  MessageCircle,
  AtSign,
  CheckSquare,
  Users,
  CheckCheck,
  Inbox,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import api from "../services/api";
import { Layout, Card, Avatar } from "../components";
import { getSocket } from "../socket";

export default function Notifications() {
  const [notifications, setNotifications] = useState([]);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  const loadNotifications = async () => {
    try {
      const res = await api.get("/notifications");
      setNotifications(res.data.notifications || []);
    } catch (err) {
      console.error("Failed to load notifications:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications();

    const socket = getSocket();
    const handleNewNotif = (newNotif) => {
      setNotifications((prev) => [newNotif, ...prev]);
    };

    socket.on("notification:new", handleNewNotif);

    return () => {
      socket.off("notification:new", handleNewNotif);
    };
  }, []);

  async function markAsRead(id, e) {
    e?.stopPropagation();
    try {
      await api.put(`/notifications/${id}/read`);
      setNotifications((prev) =>
        prev.map((n) => (n._id === id ? { ...n, read: true } : n))
      );
    } catch (err) {
      console.error("Failed to mark notification read:", err);
    }
  }

  async function markAllAsRead() {
    try {
      await api.put("/notifications/read-all");
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    } catch (err) {
      console.error("Failed to mark all notifications read:", err);
    }
  }

  async function deleteNotification(id, e) {
    e?.stopPropagation();
    try {
      await api.delete(`/notifications/${id}`);
      setNotifications((prev) => prev.filter((n) => n._id !== id));
    } catch (err) {
      console.error("Failed to delete notification:", err);
    }
  }

  async function clearReadNotifications() {
    try {
      await api.delete("/notifications/clear/read");
      setNotifications((prev) => prev.filter((n) => !n.read));
    } catch (err) {
      console.error("Failed to clear notifications:", err);
    }
  }

  // Navigate directly to relevant context
  function handleNotificationClick(item) {
    if (!item.read) markAsRead(item._id);

    if (item.type === "direct_message") {
      navigate("/messages");
    } else if (item.workspace?._id) {
      navigate(`/workspace/${item.workspace._id}`);
    } else if (item.type?.includes("task")) {
      navigate("/tasks");
    }
  }

  const filteredNotifications = useMemo(() => {
    if (filter === "unread") return notifications.filter((n) => !n.read);
    if (filter === "mention") return notifications.filter((n) => n.type === "mention");
    if (filter === "dm") return notifications.filter((n) => n.type === "direct_message");
    return notifications;
  }, [notifications, filter]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <Layout unread={unreadCount}>
      <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-9">
        {/* Header */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-3xl font-black text-[#173d32] sm:text-4xl">Notifications</h1>
              {unreadCount > 0 && (
                <span className="grid h-6 min-w-6 place-items-center rounded-full bg-[#173d32] px-2 text-xs font-bold text-white">
                  {unreadCount}
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-[#718078]">
              Stay informed about direct messages, mentions, and updates across your team.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={markAllAsRead}
              disabled={unreadCount === 0}
              className="rounded-xl border border-[#dce3dc] bg-white px-3.5 py-2 text-xs font-bold text-[#173d32] transition hover:bg-[#f0f3ef] disabled:opacity-40"
            >
              <CheckCheck size={14} className="mr-1.5 inline" />
              Mark all read
            </button>
            <button
              onClick={clearReadNotifications}
              className="rounded-xl border border-[#dce3dc] bg-white px-3.5 py-2 text-xs font-bold text-[#8a5149] transition hover:bg-red-50"
            >
              <Trash2 size={14} className="mr-1.5 inline" />
              Clear read
            </button>
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="mt-6 flex flex-wrap gap-2 border-b border-[#dce3dc] pb-3">
          {[
            ["all", "All"],
            ["unread", `Unread (${unreadCount})`],
            ["mention", "Mentions"],
            ["dm", "Direct Messages"],
          ].map(([key, label]) => (
            <button
              key={key}
              onClick={() => setFilter(key)}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${filter === key
                ? "bg-[#173d32] text-white shadow-sm"
                : "text-[#718078] hover:bg-white"
                }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Notifications Feed */}
        <div className="mt-6 space-y-3">
          {loading ? (
            [1, 2, 3].map((i) => (
              <div key={i} className="h-20 animate-pulse rounded-2xl bg-[#dfe9e2]" />
            ))
          ) : filteredNotifications.length === 0 ? (
            <Card className="p-12 text-center">
              <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#edf0eb] text-[#173d32]">
                <Inbox size={26} />
              </div>
              <h2 className="text-base font-black text-[#173d32]">All caught up</h2>
              <p className="mt-1 text-xs text-[#718078]">
                You have no notifications in this view.
              </p>
            </Card>
          ) : (
            filteredNotifications.map((notif) => (
              <Card
                key={notif._id}
                onClick={() => handleNotificationClick(notif)}
                className={`group flex cursor-pointer items-start gap-4 p-4 transition hover:border-[#173d32]/40 hover:shadow-md ${notif.read ? "bg-white opacity-75" : "border-l-4 border-l-[#173d32] bg-[#fcfdf9]"
                  }`}
              >
                {/* Actor Avatar */}
                <Avatar
                  user={notif.actor}
                  size={42}
                  online={notif.actor?.status === "online"}
                />

                {/* Content */}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#173d32]">
                      {notif.title || "Notification"}
                    </span>
                    <span className="text-[10px] text-[#8a958f]">
                      {notif.createdAt
                        ? new Date(notif.createdAt).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                          month: "short",
                          day: "numeric",
                        })
                        : ""}
                    </span>
                  </div>

                  <p className="mt-1 text-xs text-[#526159] leading-relaxed">{notif.text}</p>

                  {notif.workspace?.name && (
                    <span className="mt-2 inline-block rounded-md bg-[#edf0eb] px-2 py-0.5 text-[9px] font-bold text-[#718078]">
                      {notif.workspace.name}
                    </span>
                  )}
                </div>

                {/* Actions */}
                <div className="flex items-center gap-1 opacity-0 transition group-hover:opacity-100">
                  {!notif.read && (
                    <button
                      onClick={(e) => markAsRead(notif._id, e)}
                      className="rounded-lg p-1.5 text-[#39705c] hover:bg-[#edf0eb]"
                      title="Mark as read"
                    >
                      <Check size={15} />
                    </button>
                  )}
                  <button
                    onClick={(e) => deleteNotification(notif._id, e)}
                    className="rounded-lg p-1.5 text-[#8a5149] hover:bg-red-50"
                    title="Delete notification"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </Card>
            ))
          )}
        </div>
      </div>
    </Layout>
  );
}