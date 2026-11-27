import { useEffect, useState } from "react";
import {
  Copy,
  LogIn,
  Plus,
  Settings,
  Trash2,
  Users,
  Shield,
  RefreshCw,
  X,
  ExternalLink,
} from "lucide-react";
import { Link } from "react-router-dom";
import api from "../services/api";
import { Layout, Card, Avatar, Pill } from "../components";
import { useAuth } from "../context";

export default function Workspaces() {
  const { user } = useAuth();
  const [workspaces, setWorkspaces] = useState([]);
  const [modal, setModal] = useState(""); // "create", "join", "manage"
  const [activeWorkspace, setActiveWorkspace] = useState(null);
  const [form, setForm] = useState({ name: "", description: "" });
  const [inviteCodeInput, setInviteCodeInput] = useState("");
  const [err, setErr] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const loadWorkspaces = async () => {
    try {
      const res = await api.get("/workspaces");
      setWorkspaces(res.data.workspaces || []);
    } catch (x) {
      console.error(x);
    }
  };

  useEffect(() => {
    loadWorkspaces();
  }, []);

  async function handleCreate(e) {
    e.preventDefault();
    setErr("");
    try {
      await api.post("/workspaces", form);
      setModal("");
      setForm({ name: "", description: "" });
      loadWorkspaces();
    } catch (x) {
      setErr(x.response?.data?.message || "Failed to create workspace");
    }
  }

  async function handleJoin(e) {
    e.preventDefault();
    setErr("");
    try {
      await api.post("/workspaces/join", { inviteCode: inviteCodeInput });
      setModal("");
      setInviteCodeInput("");
      loadWorkspaces();
    } catch (x) {
      setErr(x.response?.data?.message || "Invalid or expired invite code");
    }
  }

  async function handleLeave(id) {
    if (confirm("Are you sure you want to leave this workspace?")) {
      try {
        await api.post(`/workspaces/${id}/leave`);
        loadWorkspaces();
      } catch (x) {
        alert(x.response?.data?.message || "Could not leave workspace");
      }
    }
  }

  // Admin / Owner workspace management actions
  async function openManageModal(ws) {
    setErr("");
    setSuccessMsg("");
    try {
      const res = await api.get(`/workspaces/${ws._id}`);
      setActiveWorkspace(res.data.workspace);
      setModal("manage");
    } catch {
      alert("Could not load workspace details");
    }
  }

  async function handleRegenerateInvite() {
    if (!activeWorkspace) return;
    try {
      const res = await api.post(`/workspaces/${activeWorkspace._id}/regenerate-invite`);
      setActiveWorkspace((prev) => ({ ...prev, inviteCode: res.data.inviteCode }));
      setSuccessMsg("Invite code regenerated!");
    } catch (x) {
      setErr(x.response?.data?.message || "Failed to regenerate invite code");
    }
  }

  async function handleRoleChange(userId, newRole) {
    if (!activeWorkspace) return;
    try {
      await api.post(`/workspaces/${activeWorkspace._id}/members/${userId}/role`, {
        role: newRole,
      });
      // Refresh active workspace
      const res = await api.get(`/workspaces/${activeWorkspace._id}`);
      setActiveWorkspace(res.data.workspace);
      setSuccessMsg(`Role updated to ${newRole}`);
      loadWorkspaces();
    } catch (x) {
      setErr(x.response?.data?.message || "Failed to update role");
    }
  }

  async function handleRemoveMember(userId) {
    if (!activeWorkspace || !confirm("Remove this member from the workspace?")) return;
    try {
      await api.delete(`/workspaces/${activeWorkspace._id}/members/${userId}`);
      const res = await api.get(`/workspaces/${activeWorkspace._id}`);
      setActiveWorkspace(res.data.workspace);
      setSuccessMsg("Member removed");
      loadWorkspaces();
    } catch (x) {
      setErr(x.response?.data?.message || "Failed to remove member");
    }
  }

  async function handleDeleteWorkspace() {
    if (
      !activeWorkspace ||
      !confirm("Are you absolutely sure? This will delete all channels, messages, and tasks permanently!")
    ) {
      return;
    }
    try {
      await api.delete(`/workspaces/${activeWorkspace._id}`);
      setModal("");
      loadWorkspaces();
    } catch (x) {
      setErr(x.response?.data?.message || "Failed to delete workspace");
    }
  }

  return (
    <Layout>
      <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 sm:py-9">
        {/* Header */}
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <p className="text-xs font-black uppercase tracking-[.16em] text-[#5e4caa]">
              Spaces
            </p>
            <h1 className="mt-1 text-3xl font-black text-[#173d32] sm:text-4xl">
              Workspaces
            </h1>
            <p className="mt-1.5 text-xs text-[#718078]">
              Organize team channels, tasks, and communications into clean workspaces.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => {
                setErr("");
                setModal("join");
              }}
              className="inline-flex items-center gap-1.5 rounded-2xl border border-[#cfd7d1] bg-white px-4 py-2.5 text-xs font-black text-[#173d32] transition hover:bg-[#f5f6f3]"
            >
              <LogIn size={15} />
              <span>Join Workspace</span>
            </button>
            <button
              onClick={() => {
                setErr("");
                setModal("create");
              }}
              className="inline-flex items-center gap-1.5 rounded-2xl bg-[#17352f] px-4 py-2.5 text-xs font-black text-white transition hover:bg-[#205746]"
            >
              <Plus size={15} />
              <span>Create Workspace</span>
            </button>
          </div>
        </div>

        {/* Workspaces List Grid */}
        <div className="mt-8 grid gap-5 lg:grid-cols-2">
          {workspaces.map((w) => {
            const isOwner = w.role === "owner";
            const isAdmin = w.role === "admin";
            const canManage = isOwner || isAdmin;

            return (
              <Card key={w._id} className="p-6">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="grid h-12 w-12 place-items-center rounded-2xl bg-[#dfe9e2] text-lg font-black text-[#17352f]">
                      {w.name[0]?.toUpperCase()}
                    </div>
                    <h2 className="mt-4 text-xl font-black text-[#173d32]">{w.name}</h2>
                    <p className="mt-1 text-xs text-[#718078]">
                      {w.description || "No description provided"}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1.5">
                    <span className="rounded-full bg-[#eeeafe] px-2.5 py-1 text-[11px] font-black text-[#6250cb]">
                      {w.members?.length || 0} members
                    </span>
                    <span className="rounded-md bg-[#edf0eb] px-2 py-0.5 text-[10px] font-bold uppercase text-[#526159]">
                      {w.role || "Member"}
                    </span>
                  </div>
                </div>

                {/* Invite Code Box */}
                <div className="mt-5 flex items-center justify-between rounded-2xl bg-[#f0f3ef] p-3.5">
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-widest text-[#718078]">
                      Invite Code
                    </p>
                    <p className="mt-0.5 font-mono text-sm font-black tracking-widest text-[#173d32]">
                      {w.inviteCode}
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(w.inviteCode);
                      alert("Invite code copied to clipboard!");
                    }}
                    className="rounded-xl bg-white p-2 shadow-xs transition hover:bg-[#f8f9f6]"
                    title="Copy invite code"
                  >
                    <Copy size={15} />
                  </button>
                </div>

                {/* Footer: Member avatars & Actions */}
                <div className="mt-6 flex items-center justify-between border-t border-[#edf0ec] pt-4">
                  <div className="flex -space-x-2">
                    {(w.members || []).slice(0, 5).map((m) => {
                      const u = m.user || m;
                      return (
                        <Avatar
                          key={u._id}
                          user={u}
                          size={32}
                          online={u.status === "online"}
                        />
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-2">
                    {canManage && (
                      <button
                        onClick={() => openManageModal(w)}
                        className="rounded-xl border border-[#dce3dc] bg-white px-3 py-2 text-xs font-bold text-[#173d32] hover:bg-[#f0f3ef]"
                        title="Manage workspace settings & members"
                      >
                        <Settings size={14} className="mr-1 inline" />
                        Manage
                      </button>
                    )}

                    {!isOwner && (
                      <button
                        onClick={() => handleLeave(w._id)}
                        className="rounded-xl px-3 py-2 text-xs font-bold text-[#8b5a53] hover:bg-red-50"
                      >
                        Leave
                      </button>
                    )}

                    <Link
                      to={`/workspace/${w._id}`}
                      className="rounded-xl bg-[#17352f] px-4 py-2 text-xs font-black text-white hover:bg-[#205746]"
                    >
                      Open
                    </Link>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>

        {/* Modal: Create Workspace */}
        {modal === "create" && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
            <div className="w-full max-w-md rounded-[26px] bg-white p-6 shadow-2xl">
              <h2 className="text-xl font-black text-[#173d32]">Create Workspace</h2>
              {err && <p className="mt-3 rounded-xl bg-red-50 p-3 text-xs text-red-700">{err}</p>}
              <form onSubmit={handleCreate} className="mt-5 space-y-4">
                <input
                  required
                  placeholder="Workspace name (e.g. Engineering Team)"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full rounded-xl border p-3 text-sm outline-none focus:border-[#173d32]"
                />
                <textarea
                  placeholder="Description..."
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full resize-none rounded-xl border p-3 text-sm outline-none focus:border-[#173d32]"
                />
                <button className="w-full rounded-xl bg-[#17352f] py-3 text-xs font-black text-white hover:bg-[#205746]">
                  Create Workspace
                </button>
              </form>
              <button onClick={() => setModal("")} className="mt-3 w-full py-1 text-xs text-gray-500">
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Modal: Join Workspace */}
        {modal === "join" && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
            <div className="w-full max-w-md rounded-[26px] bg-white p-6 shadow-2xl">
              <h2 className="text-xl font-black text-[#173d32]">Join Workspace</h2>
              <p className="mt-1 text-xs text-[#718078]">
                Enter the invite code shared by your team administrator.
              </p>
              {err && <p className="mt-3 rounded-xl bg-red-50 p-3 text-xs text-red-700">{err}</p>}
              <form onSubmit={handleJoin} className="mt-5 space-y-4">
                <input
                  required
                  placeholder="Invite code (e.g. 7A8B9C)"
                  value={inviteCodeInput}
                  onChange={(e) => setInviteCodeInput(e.target.value.toUpperCase())}
                  className="w-full rounded-xl border p-3 font-mono text-sm uppercase outline-none focus:border-[#173d32]"
                />
                <button className="w-full rounded-xl bg-[#17352f] py-3 text-xs font-black text-white hover:bg-[#205746]">
                  Join Workspace
                </button>
              </form>
              <button onClick={() => setModal("")} className="mt-3 w-full py-1 text-xs text-gray-500">
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Modal: Manage Workspace & Member Roles */}
        {modal === "manage" && activeWorkspace && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
            <div className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-[28px] bg-white shadow-2xl">
              <div className="flex items-center justify-between border-b border-[#edf0ec] p-5">
                <div className="flex items-center gap-2">
                  <Shield size={18} className="text-[#173d32]" />
                  <h2 className="text-lg font-black text-[#173d32]">
                    Manage {activeWorkspace.name}
                  </h2>
                </div>
                <button onClick={() => setModal("")} className="rounded-xl p-2 hover:bg-[#f0f3ef]">
                  <X size={18} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                {err && <p className="rounded-xl bg-red-50 p-3 text-xs text-red-700">{err}</p>}
                {successMsg && (
                  <p className="rounded-xl bg-green-50 p-3 text-xs text-green-700">{successMsg}</p>
                )}

                {/* Invite code management */}
                <div className="rounded-2xl bg-[#edf0eb] p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-[10px] font-bold uppercase text-[#718078]">
                        Invite Code
                      </span>
                      <p className="font-mono text-base font-black tracking-widest text-[#173d32]">
                        {activeWorkspace.inviteCode}
                      </p>
                    </div>
                    <button
                      onClick={handleRegenerateInvite}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#dce3dc] bg-white px-3 py-2 text-xs font-bold text-[#173d32] hover:bg-[#f8f9f6]"
                    >
                      <RefreshCw size={13} />
                      Regenerate
                    </button>
                  </div>
                </div>

                {/* Members list & role modification */}
                <div>
                  <h3 className="text-sm font-black text-[#173d32]">
                    Members ({activeWorkspace.members?.length || 0})
                  </h3>
                  <div className="mt-3 divide-y divide-[#edf0ec] rounded-2xl border border-[#dce3dc]">
                    {activeWorkspace.members?.map((m) => {
                      const u = m.user || m;
                      const isOwner = m.role === "owner";
                      const currentIsOwner = activeWorkspace.role === "owner";

                      return (
                        <div
                          key={u._id}
                          className="flex items-center justify-between p-3.5 text-xs"
                        >
                          <div className="flex items-center gap-3">
                            <Avatar user={u} size={36} online={u.status === "online"} />
                            <div>
                              <p className="font-bold text-[#173d32]">{u.name}</p>
                              <p className="text-[10px] text-[#718078]">@{u.username}</p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            {isOwner ? (
                              <span className="rounded-md bg-[#e7e3fb] px-2 py-1 text-[10px] font-black uppercase text-[#173d32]">
                                Owner
                              </span>
                            ) : currentIsOwner ? (
                              <select
                                value={m.role}
                                onChange={(e) => handleRoleChange(u._id, e.target.value)}
                                className="rounded-lg border border-[#d8dfd9] bg-white px-2 py-1 text-xs font-bold text-[#173d32]"
                              >
                                <option value="member">Member</option>
                                <option value="admin">Admin</option>
                              </select>
                            ) : (
                              <span className="rounded-md bg-[#edf0eb] px-2 py-1 text-[10px] font-bold uppercase text-[#526159]">
                                {m.role}
                              </span>
                            )}

                            {!isOwner && (currentIsOwner || m.role === "member") && (
                              <button
                                onClick={() => handleRemoveMember(u._id)}
                                className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"
                                title="Remove member"
                              >
                                <Trash2 size={14} />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Danger Zone for Workspace Owner */}
                {activeWorkspace.role === "owner" && (
                  <div className="rounded-2xl border border-red-200 bg-red-50/50 p-4">
                    <h4 className="text-xs font-black uppercase text-red-700">Danger Zone</h4>
                    <p className="mt-1 text-xs text-red-600">
                      Permanently delete this workspace and all its channels, messages, and tasks.
                    </p>
                    <button
                      onClick={handleDeleteWorkspace}
                      className="mt-3 rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700"
                    >
                      Delete Workspace Permanently
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}