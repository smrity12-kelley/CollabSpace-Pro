import { useEffect, useState } from "react";
import {
  Camera,
  ExternalLink,
  Save,
  MapPin,
  Briefcase,
  Link as LinkIcon,
  Trash2,
  Calendar,
  Check,
  AlertCircle,
  Globe,
  Activity,
} from "lucide-react";
import api from "../services/api";
import { useAuth } from "../context";
import { Avatar, Card, Layout, Pill } from "../components";

export default function Profile() {
  const { user, setUser } = useAuth();
  const [form, setForm] = useState({
    name: user?.name || "",
    username: user?.username || "",
    avatar: user?.avatar || "",
    bio: user?.bio || "",
    jobTitle: user?.jobTitle || "",
    location: user?.location || "",
    portfolio: user?.portfolio || "",
    linkedin: user?.linkedin || "",
    status: user?.status || "online",
    skills: (user?.skills || []).join(", "),
  });

  const [msg, setMsg] = useState({ text: "", type: "" });
  const [stats, setStats] = useState({ messages: 0, workspaces: 0, tasksAssigned: 0 });
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (!user?._id && !user?.id) return;
    const uid = user._id || user.id;
    api
      .get(`/users/${uid}`)
      .then((res) => {
        if (res.data?.stats) setStats(res.data.stats);
        if (res.data?.user) {
          const fresh = res.data.user;
          setForm((prev) => ({
            ...prev,
            ...fresh,
            skills: (fresh.skills || []).join(", "),
          }));
        }
      })
      .catch(() => {});
  }, [user]);

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setMsg({ text: "", type: "" });

    // Validate URLs if provided
    if (form.portfolio && !/^https?:\/\/.+/i.test(form.portfolio.trim())) {
      setMsg({ text: "Portfolio URL must start with http:// or https://", type: "error" });
      setSaving(false);
      return;
    }
    if (form.linkedin && !/^https?:\/\/.+/i.test(form.linkedin.trim())) {
      setMsg({ text: "LinkedIn URL must start with http:// or https://", type: "error" });
      setSaving(false);
      return;
    }

    try {
      const payload = {
        name: form.name.trim(),
        username: form.username.trim(),
        avatar: form.avatar,
        bio: form.bio.trim(),
        jobTitle: form.jobTitle.trim(),
        location: form.location.trim(),
        portfolio: form.portfolio.trim(),
        linkedin: form.linkedin.trim(),
        status: form.status,
        skills: form.skills
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      };

      const res = await api.put("/auth/profile", payload);
      const updatedUser = res.data.user;
      setUser(updatedUser);
      localStorage.setItem("collab_user", JSON.stringify(updatedUser));
      setMsg({ text: "Profile updated successfully!", type: "success" });
    } catch (err) {
      setMsg({
        text: err.response?.data?.message || "Failed to save profile.",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handlePhotoUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      setMsg({ text: "Photo must be under 5MB", type: "error" });
      return;
    }

    setUploading(true);
    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await api.post("/uploads", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      const photoUrl = res.data.file.url;
      setForm((prev) => ({ ...prev, avatar: photoUrl }));
      setMsg({ text: "Photo uploaded. Save profile to apply changes.", type: "success" });
    } catch (err) {
      setMsg({
        text: err.response?.data?.message || "Photo upload failed.",
        type: "error",
      });
    } finally {
      setUploading(false);
    }
  }

  function handleRemovePhoto() {
    setForm((prev) => ({ ...prev, avatar: "" }));
    setMsg({ text: "Photo removed. Save profile to apply changes.", type: "success" });
  }

  const joinedDate = user?.createdAt
    ? new Date(user.createdAt).toLocaleDateString([], {
        month: "long",
        year: "numeric",
      })
    : "Recently";

  return (
    <Layout>
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-9">
        {/* Profile Hero Header */}
        <section className="relative overflow-hidden rounded-[34px] bg-[#17352f] p-6 text-white shadow-xl sm:p-10">
          <div className="flex flex-col items-start gap-6 sm:flex-row sm:items-center">
            {/* Avatar & Photo Actions */}
            <div className="relative group">
              <Avatar
                user={{ ...user, avatar: form.avatar, name: form.name }}
                size={110}
                online={form.status === "online"}
              />
              <label
                className="absolute bottom-0 right-0 grid h-9 w-9 cursor-pointer place-items-center rounded-full bg-[#e7e3fb] text-[#17352f] shadow-md transition hover:scale-105"
                title="Upload new photo"
              >
                <Camera size={16} />
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  disabled={uploading}
                  className="hidden"
                />
              </label>

              {form.avatar && (
                <button
                  type="button"
                  onClick={handleRemovePhoto}
                  className="absolute -top-1 -right-1 grid h-7 w-7 place-items-center rounded-full bg-red-600 text-white shadow-md transition hover:bg-red-700"
                  title="Remove photo"
                >
                  <Trash2 size={13} />
                </button>
              )}
            </div>

            {/* Name, Handle & Quick info */}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-bold text-[#c7bfff]">
                  @{form.username || "username"}
                </span>
                <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-bold text-[#bce5d4]">
                  Member since {joinedDate}
                </span>
              </div>
              <h1 className="mt-1 text-3xl font-black sm:text-4xl">{form.name}</h1>
              <p className="mt-1.5 text-sm text-[#bdccc5]">
                {form.jobTitle || "Full-stack Developer"}
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-white">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      form.status === "online"
                        ? "bg-[#52c789]"
                        : form.status === "away"
                        ? "bg-[#f3c969]"
                        : form.status === "dnd"
                        ? "bg-red-400"
                        : "bg-gray-400"
                    }`}
                  />
                  {form.status.toUpperCase()}
                </span>
                {form.location && (
                  <span className="flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-[#d8f4e9]">
                    <MapPin size={12} /> {form.location}
                  </span>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Feedback Alert */}
        {msg.text && (
          <div
            className={`mt-5 flex items-center justify-between rounded-2xl p-4 text-xs font-bold ${
              msg.type === "error"
                ? "bg-red-50 text-red-700 border border-red-200"
                : "bg-[#eaf4ee] text-[#173d32] border border-[#d8dfd9]"
            }`}
          >
            <div className="flex items-center gap-2">
              {msg.type === "error" ? <AlertCircle size={16} /> : <Check size={16} />}
              <span>{msg.text}</span>
            </div>
            <button onClick={() => setMsg({ text: "", type: "" })}>×</button>
          </div>
        )}

        {/* Profile Edit Form & Sidebar Grid */}
        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
          {/* Main Edit Form */}
          <Card className="p-6 sm:p-8">
            <h2 className="text-xl font-black text-[#173d32]">Edit Profile Details</h2>
            <p className="mt-1 text-xs text-[#718078]">
              Manage your personal and public information visible to your team.
            </p>

            <form onSubmit={handleSave} className="mt-6 space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-[#30483f]">Full Name</label>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full rounded-xl border border-[#ccd5cf] bg-white p-3 text-sm outline-none focus:border-[#173d32]"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-[#30483f]">Username</label>
                  <input
                    required
                    value={form.username}
                    onChange={(e) => setForm({ ...form, username: e.target.value })}
                    className="w-full rounded-xl border border-[#ccd5cf] bg-white p-3 text-sm outline-none focus:border-[#173d32]"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-[#30483f]">Job Title</label>
                  <input
                    value={form.jobTitle}
                    onChange={(e) => setForm({ ...form, jobTitle: e.target.value })}
                    placeholder="e.g. Lead Designer"
                    className="w-full rounded-xl border border-[#ccd5cf] bg-white p-3 text-sm outline-none focus:border-[#173d32]"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-[#30483f]">Location</label>
                  <input
                    value={form.location}
                    onChange={(e) => setForm({ ...form, location: e.target.value })}
                    placeholder="e.g. San Francisco, CA"
                    className="w-full rounded-xl border border-[#ccd5cf] bg-white p-3 text-sm outline-none focus:border-[#173d32]"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-[#30483f]">Presence Status</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                    className="w-full rounded-xl border border-[#ccd5cf] bg-white p-3 text-sm outline-none focus:border-[#173d32]"
                  >
                    <option value="online">Online</option>
                    <option value="away">Away</option>
                    <option value="dnd">Do Not Disturb</option>
                    <option value="offline">Offline</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-[#30483f]">Portfolio URL</label>
                  <input
                    type="url"
                    value={form.portfolio}
                    onChange={(e) => setForm({ ...form, portfolio: e.target.value })}
                    placeholder="https://yourportfolio.com"
                    className="w-full rounded-xl border border-[#ccd5cf] bg-white p-3 text-sm outline-none focus:border-[#173d32]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-bold text-[#30483f]">LinkedIn URL</label>
                  <input
                    type="url"
                    value={form.linkedin}
                    onChange={(e) => setForm({ ...form, linkedin: e.target.value })}
                    placeholder="https://linkedin.com/in/username"
                    className="w-full rounded-xl border border-[#ccd5cf] bg-white p-3 text-sm outline-none focus:border-[#173d32]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-bold text-[#30483f]">Bio</label>
                  <textarea
                    rows={3}
                    value={form.bio}
                    onChange={(e) => setForm({ ...form, bio: e.target.value })}
                    placeholder="Tell your team a little bit about yourself, your interests, and what you're working on."
                    className="w-full resize-none rounded-xl border border-[#ccd5cf] bg-white p-3 text-sm outline-none focus:border-[#173d32]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-bold text-[#30483f]">
                    Skills <span className="font-normal text-gray-400">(separated by commas)</span>
                  </label>
                  <input
                    value={form.skills}
                    onChange={(e) => setForm({ ...form, skills: e.target.value })}
                    placeholder="React, Node.js, TypeScript, UI Design"
                    className="w-full rounded-xl border border-[#ccd5cf] bg-white p-3 text-sm outline-none focus:border-[#173d32]"
                  />
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={saving || uploading}
                  className="flex items-center justify-center gap-2 rounded-xl bg-[#17352f] px-6 py-3 text-sm font-black text-white transition hover:bg-[#205746] disabled:opacity-50"
                >
                  <Save size={16} />
                  <span>{saving ? "Saving Changes..." : "Save Profile"}</span>
                </button>
              </div>
            </form>
          </Card>

          {/* Sidebar Stats & Links */}
          <div className="space-y-5">
            {/* Activity Card */}
            <Card className="p-6">
              <div className="flex items-center gap-2">
                <Activity size={18} className="text-[#173d32]" />
                <h3 className="font-black text-[#173d32]">Activity Overview</h3>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-2xl bg-[#f0f3ef] p-4 text-center">
                  <p className="text-[11px] font-bold text-gray-500">Messages</p>
                  <p className="mt-1 text-2xl font-black text-[#173d32]">{stats.messages || 0}</p>
                </div>
                <div className="rounded-2xl bg-[#f0f3ef] p-4 text-center">
                  <p className="text-[11px] font-bold text-gray-500">Workspaces</p>
                  <p className="mt-1 text-2xl font-black text-[#173d32]">{stats.workspaces || 0}</p>
                </div>
              </div>
            </Card>

            {/* Profile Links Card */}
            <Card className="p-6">
              <h3 className="font-black text-[#173d32]">Web & Social</h3>
              <div className="mt-4 space-y-3">
                {form.portfolio ? (
                  <a
                    href={form.portfolio}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 rounded-xl border border-[#dce3dc] p-3 text-xs font-bold text-[#173d32] transition hover:bg-[#f0f3ef]"
                  >
                    <Globe size={15} />
                    <span className="truncate">{form.portfolio}</span>
                    <ExternalLink size={13} className="ml-auto text-[#718078]" />
                  </a>
                ) : (
                  <p className="text-xs text-[#8a958f]">No portfolio link added yet.</p>
                )}

                {form.linkedin ? (
                  <a
                    href={form.linkedin}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 rounded-xl border border-[#dce3dc] p-3 text-xs font-bold text-[#173d32] transition hover:bg-[#f0f3ef]"
                  >
                    <LinkIcon size={15} />
                    <span className="truncate">{form.linkedin}</span>
                    <ExternalLink size={13} className="ml-auto text-[#718078]" />
                  </a>
                ) : (
                  <p className="text-xs text-[#8a958f]">No LinkedIn link added yet.</p>
                )}
              </div>
            </Card>
          </div>
        </div>
      </div>
    </Layout>
  );
}