import { useEffect, useState } from "react";
import {
  MessageCircle,
  MapPin,
  Briefcase,
  ExternalLink,
  Calendar,
  Globe,
  Link as LinkIcon,
  ChevronLeft,
  CheckCircle2,
} from "lucide-react";
import { useNavigate, useParams, Link } from "react-router-dom";
import api from "../services/api";
import { useAuth } from "../context";
import { Avatar, Card, Layout, Pill } from "../components";

export default function UserProfile() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [targetUser, setTargetUser] = useState(null);
  const [stats, setStats] = useState({
    messages: 0,
    workspaces: 0,
    tasksAssigned: 0,
    tasksCompleted: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function loadUserProfile() {
      try {
        const res = await api.get(`/users/${id}`);
        if (!active) return;
        setTargetUser(res.data.user);
        if (res.data.stats) setStats(res.data.stats);
      } catch (err) {
        console.error("Failed to load user profile:", err);
      } finally {
        if (active) setLoading(false);
      }
    }

    if (id) loadUserProfile();

    return () => {
      active = false;
    };
  }, [id]);

  async function handleDirectMessage() {
    try {
      const res = await api.post("/conversations", { userId: id });
      navigate(`/messages/${res.data.conversation._id}`);
    } catch (err) {
      console.error("Failed to start DM:", err);
    }
  }

  if (loading) {
    return (
      <Layout>
        <div className="flex min-h-[70vh] items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#17352f] border-t-transparent" />
            <span className="text-xs font-bold text-[#71807a]">Loading profile...</span>
          </div>
        </div>
      </Layout>
    );
  }

  if (!targetUser) {
    return (
      <Layout>
        <div className="mx-auto max-w-xl py-16 text-center">
          <h2 className="text-2xl font-black text-[#173d32]">User Not Found</h2>
          <p className="mt-2 text-sm text-[#718078]">
            The user profile you are looking for does not exist or has been removed.
          </p>
          <Link
            to="/directory"
            className="mt-5 inline-flex rounded-xl bg-[#17352f] px-5 py-2.5 text-xs font-black text-white"
          >
            Back to Directory
          </Link>
        </div>
      </Layout>
    );
  }

  const isSelf = String(user?._id || user?.id) === String(targetUser._id);
  const joinedDate = targetUser.createdAt
    ? new Date(targetUser.createdAt).toLocaleDateString([], {
        month: "long",
        year: "numeric",
      })
    : "Recently";

  return (
    <Layout>
      <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-9">
        <button
          onClick={() => navigate(-1)}
          className="mb-4 inline-flex items-center gap-1.5 text-xs font-bold text-[#718078] hover:text-[#173d32]"
        >
          <ChevronLeft size={16} />
          <span>Back</span>
        </button>

        <Card className="overflow-hidden">
          {/* Cover Header */}
          <div className="h-36 bg-[#17352f]" />

          {/* Profile details container */}
          <div className="-mt-14 px-6 pb-8 sm:px-10">
            {/* Avatar & Action Button */}
            <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
              <Avatar
                user={targetUser}
                size={110}
                online={targetUser.status === "online"}
              />

              {!isSelf && (
                <button
                  onClick={handleDirectMessage}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#17352f] px-5 py-3 text-xs font-black text-white shadow-md transition hover:bg-[#205746]"
                >
                  <MessageCircle size={16} />
                  <span>Message</span>
                </button>
              )}
            </div>

            {/* User Bio and Info */}
            <div className="mt-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-bold text-[#6250cb]">
                  @{targetUser.username}
                </span>
                <span className="rounded-full bg-[#edf0eb] px-2.5 py-0.5 text-[10px] font-bold text-[#526159]">
                  Member since {joinedDate}
                </span>
              </div>
              <h1 className="mt-1 text-3xl font-black text-[#173d32] sm:text-4xl">
                {targetUser.name}
              </h1>
              <p className="mt-1 text-sm font-bold text-[#65736c]">
                {targetUser.jobTitle || "Team Member"}
              </p>

              <div className="mt-3 flex flex-wrap gap-2">
                <Pill>
                  <span
                    className={`mr-1.5 inline-block h-2 w-2 rounded-full ${
                      targetUser.status === "online"
                        ? "bg-[#52c789]"
                        : targetUser.status === "away"
                        ? "bg-[#f3c969]"
                        : "bg-gray-400"
                    }`}
                  />
                  {targetUser.status || "offline"}
                </Pill>
                {targetUser.location && (
                  <Pill>
                    <MapPin size={12} className="mr-1 inline" />
                    {targetUser.location}
                  </Pill>
                )}
                {targetUser.lastSeen && (
                  <Pill>
                    Last active:{" "}
                    {new Date(targetUser.lastSeen).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </Pill>
                )}
              </div>
            </div>

            {/* Profile Grid: Bio & Skills vs Stats & Links */}
            <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_320px]">
              <div>
                <h2 className="text-base font-black text-[#173d32]">About</h2>
                <p className="mt-2 text-sm leading-relaxed text-[#526159]">
                  {targetUser.bio || "This team member has not written a bio yet."}
                </p>

                <h2 className="mt-6 text-base font-black text-[#173d32]">Skills & Expertise</h2>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {(targetUser.skills || []).length > 0 ? (
                    targetUser.skills.map((skill) => <Pill key={skill}>{skill}</Pill>)
                  ) : (
                    <span className="text-xs text-[#8a958f]">No skills listed</span>
                  )}
                </div>
              </div>

              {/* Stats & Links */}
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-[#edf0eb] p-4 text-center">
                    <p className="text-[10px] font-bold uppercase text-[#718078]">Messages</p>
                    <p className="mt-1 text-2xl font-black text-[#173d32]">{stats.messages}</p>
                  </div>
                  <div className="rounded-2xl bg-[#edf0eb] p-4 text-center">
                    <p className="text-[10px] font-bold uppercase text-[#718078]">Workspaces</p>
                    <p className="mt-1 text-2xl font-black text-[#173d32]">{stats.workspaces}</p>
                  </div>
                  <div className="rounded-2xl bg-[#edf0eb] p-4 text-center">
                    <p className="text-[10px] font-bold uppercase text-[#718078]">Assigned</p>
                    <p className="mt-1 text-2xl font-black text-[#173d32]">{stats.tasksAssigned}</p>
                  </div>
                  <div className="rounded-2xl bg-[#edf0eb] p-4 text-center">
                    <p className="text-[10px] font-bold uppercase text-[#718078]">Completed</p>
                    <p className="mt-1 text-2xl font-black text-[#39705c]">{stats.tasksCompleted}</p>
                  </div>
                </div>

                {/* Portfolio / LinkedIn links */}
                <div className="rounded-2xl border border-[#dce3dc] p-4 space-y-2">
                  <span className="text-[10px] font-black uppercase tracking-wider text-[#718078]">
                    Links
                  </span>
                  {targetUser.portfolio && (
                    <a
                      href={targetUser.portfolio}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 text-xs font-bold text-[#173d32] hover:underline"
                    >
                      <Globe size={14} />
                      <span className="truncate">Portfolio</span>
                      <ExternalLink size={12} className="ml-auto text-[#718078]" />
                    </a>
                  )}
                  {targetUser.linkedin && (
                    <a
                      href={targetUser.linkedin}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 text-xs font-bold text-[#173d32] hover:underline"
                    >
                      <LinkIcon size={14} />
                      <span className="truncate">LinkedIn</span>
                      <ExternalLink size={12} className="ml-auto text-[#718078]" />
                    </a>
                  )}
                  {!targetUser.portfolio && !targetUser.linkedin && (
                    <p className="text-xs text-[#8a958f]">No external links provided.</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </Card>
      </div>
    </Layout>
  );
}