import { useEffect, useState } from "react";
import {
  BarChart3,
  CheckCircle,
  MessageSquare,
  Users,
  Clock,
  TrendingUp,
  Hash,
  Activity,
  Layers,
} from "lucide-react";
import { useParams, useNavigate } from "react-router-dom";
import api from "../services/api";
import { Card, Layout, Avatar, Pill } from "../components";

export default function Analytics() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [workspaces, setWorkspaces] = useState([]);
  const [loading, setLoading] = useState(true);

  // Load workspaces list
  useEffect(() => {
    api
      .get("/workspaces")
      .then((res) => setWorkspaces(res.data.workspaces || []))
      .catch(() => {});
  }, []);

  // Load analytics for workspace
  useEffect(() => {
    let active = true;
    setLoading(true);

    const targetId = id || "default";
    api
      .get(`/analytics/${targetId}`)
      .then((res) => {
        if (active) setStats(res.data.stats);
      })
      .catch((err) => console.error("Analytics fetch error:", err))
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  if (loading || !stats) {
    return (
      <Layout>
        <div className="flex min-h-[70vh] items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#17352f] border-t-transparent" />
            <span className="text-xs font-bold text-[#71807a]">Loading analytics data...</span>
          </div>
        </div>
      </Layout>
    );
  }

  // Calculate max count for activity trend scaling
  const maxTrendCount = Math.max(1, ...(stats.activityTrends || []).map((t) => t.count));

  return (
    <Layout>
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-9">
        {/* Header & Workspace Switcher */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h1 className="text-3xl font-black text-[#173d32] sm:text-4xl">
              Workspace Analytics
            </h1>
            <p className="mt-1 text-xs text-[#718078]">
              Genuine metrics and activity patterns for{" "}
              <b className="text-[#173d32]">{stats.workspaceName || "your workspace"}</b>.
            </p>
          </div>

          {workspaces.length > 0 && (
            <select
              value={id || ""}
              onChange={(e) => navigate(`/analytics/${e.target.value}`)}
              className="rounded-xl border border-[#dce3dc] bg-white px-3.5 py-2 text-xs font-bold text-[#173d32] outline-none"
            >
              {workspaces.map((ws) => (
                <option key={ws._id} value={ws._id}>
                  {ws.name}
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Top 4 Metrics Cards */}
        <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            [MessageSquare, "Total Messages", stats.messages, "Messages sent in workspace", "bg-[#e4f3ec] text-[#39705c]"],
            [Users, "Workspace Members", stats.members, "Connected teammates", "bg-[#fff0d0] text-[#a16b21]"],
            [BarChart3, "Total Tasks", stats.tasks, `${stats.completedTasks} completed`, "bg-[#e7e3fb] text-[#5e4caa]"],
            [CheckCircle, "Completion Rate", `${stats.completionRate}%`, `${stats.pendingTasks} pending tasks`, "bg-[#dff1e7] text-[#39705c]"],
          ].map(([Icon, label, value, sub, tone]) => (
            <Card key={label} className="p-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-bold text-[#78857f]">{label}</p>
                  <p className="mt-3 text-3xl font-black text-[#173d32]">{value}</p>
                  <p className="mt-1 text-[11px] text-[#98a39d]">{sub}</p>
                </div>
                <span className={`rounded-xl p-3 ${tone}`}>
                  <Icon size={19} />
                </span>
              </div>
            </Card>
          ))}
        </div>

        {/* 7-Day Activity Trends & Task Distribution Grid */}
        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px]">
          {/* Activity Trends Bar Chart */}
          <Card className="p-6">
            <div className="flex items-center gap-2">
              <TrendingUp size={18} className="text-[#173d32]" />
              <h2 className="text-base font-black text-[#173d32]">Message Activity (Past 7 Days)</h2>
            </div>
            <p className="mt-1 text-xs text-[#718078]">
              Daily message activity across public and private channels in this workspace.
            </p>

            <div className="mt-6 flex h-48 items-end gap-3 sm:gap-5 border-b border-[#edf0ec] pb-3">
              {(stats.activityTrends || []).map((t, i) => {
                const heightPercent = Math.max(8, Math.round((t.count / maxTrendCount) * 100));
                return (
                  <div key={i} className="flex flex-1 flex-col items-center gap-2 h-full justify-end">
                    <span className="text-[10px] font-bold text-[#718078]">{t.count}</span>
                    <div
                      style={{ height: `${heightPercent}%` }}
                      className="w-full max-w-[42px] rounded-t-xl bg-[#17352f] transition-all hover:bg-[#245747]"
                      title={`${t.count} messages on ${t.label}`}
                    />
                    <span className="text-[9px] font-bold text-[#8a958f]">{t.label.split(",")[0]}</span>
                  </div>
                );
              })}
            </div>
          </Card>

          {/* Task Status Distribution */}
          <Card className="p-6">
            <div className="flex items-center gap-2">
              <Layers size={18} className="text-[#173d32]" />
              <h2 className="text-base font-black text-[#173d32]">Tasks by Status</h2>
            </div>
            <p className="mt-1 text-xs text-[#718078]">
              Live status breakdown of workspace deliverables.
            </p>

            <div className="mt-5 space-y-3">
              {[
                ["Todo", stats.tasksByStatus?.todo || 0, "bg-[#edf3ef] text-[#39705c]"],
                ["In Progress", stats.tasksByStatus?.in_progress || 0, "bg-[#e7e3fb] text-[#5e4caa]"],
                ["Review", stats.tasksByStatus?.review || 0, "bg-[#fff0d0] text-[#a16b21]"],
                ["Done", stats.tasksByStatus?.done || 0, "bg-[#dff1e7] text-[#39705c]"],
              ].map(([statusLabel, count, tone]) => (
                <div key={statusLabel} className="flex items-center justify-between rounded-xl bg-[#f8f9f6] p-3 text-xs">
                  <span className="font-bold text-[#30483f]">{statusLabel}</span>
                  <span className={`rounded-md px-2 py-0.5 font-black ${tone}`}>{count}</span>
                </div>
              ))}
            </div>
          </Card>
        </div>

        {/* Most Active Channels & Top Members */}
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          {/* Channels Ranking */}
          <Card className="p-6">
            <h2 className="text-base font-black text-[#173d32]">Most Active Channels</h2>
            <div className="mt-4 space-y-2.5">
              {(stats.activeChannels || []).length > 0 ? (
                stats.activeChannels.map((c) => (
                  <div key={c.channelId} className="flex items-center gap-3 rounded-xl border border-[#edf0ec] p-3 text-xs">
                    <Hash size={16} className="text-[#173d32]" />
                    <span className="font-bold text-[#173d32]">#{c.name}</span>
                    {c.type === "private" && <Pill>Private</Pill>}
                    <span className="ml-auto font-bold text-[#718078]">{c.count} messages</span>
                  </div>
                ))
              ) : (
                <p className="py-4 text-xs text-[#8a958f]">No channel activity recorded yet.</p>
              )}
            </div>
          </Card>

          {/* Members Ranking */}
          <Card className="p-6">
            <h2 className="text-base font-black text-[#173d32]">Top Contributors</h2>
            <div className="mt-4 space-y-2.5">
              {(stats.topUsers || []).length > 0 ? (
                stats.topUsers.map((u) => (
                  <div key={u.userId} className="flex items-center gap-3 rounded-xl border border-[#edf0ec] p-3 text-xs">
                    <Avatar user={u} size={32} />
                    <div className="min-w-0">
                      <p className="truncate font-bold text-[#173d32]">{u.name}</p>
                      <p className="truncate text-[10px] text-[#718078]">@{u.username}</p>
                    </div>
                    <span className="ml-auto font-bold text-[#718078]">{u.count} messages</span>
                  </div>
                ))
              ) : (
                <p className="py-4 text-xs text-[#8a958f]">No messages recorded yet.</p>
              )}
            </div>
          </Card>
        </div>
      </div>
    </Layout>
  );
}