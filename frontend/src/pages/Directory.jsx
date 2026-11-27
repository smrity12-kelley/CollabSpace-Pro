import { useEffect, useState } from "react";
import { Search, MessageCircle, MapPin } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import api from "../services/api";
import { Avatar, Card, Layout, Pill } from "../components";

export default function Directory() {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    api
      .get("/users/directory")
      .then((r) => setUsers(r.data.users || []))
      .catch((err) => console.error("Directory fetch error:", err))
      .finally(() => setLoading(false));
  }, []);

  async function startDirectMessage(userId, e) {
    e.preventDefault();
    e.stopPropagation();
    try {
      const res = await api.post("/conversations", { userId });
      navigate(`/messages/${res.data.conversation._id}`);
    } catch (err) {
      console.error("Failed to start conversation:", err);
    }
  }

  const filteredUsers = users.filter((u) => {
    const term = search.toLowerCase();
    return (
      u.name?.toLowerCase().includes(term) ||
      u.username?.toLowerCase().includes(term) ||
      u.jobTitle?.toLowerCase().includes(term) ||
      (u.skills || []).some((s) => s.toLowerCase().includes(term))
    );
  });

  return (
    <Layout>
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-9">
        <div>
          <p className="text-xs font-black uppercase tracking-[.18em] text-[#5e4caa]">People</p>
          <h1 className="mt-1 text-3xl font-black text-[#173d32] sm:text-4xl">Team Directory</h1>
          <p className="mt-1.5 text-xs text-[#718078]">
            Browse colleagues, discover skills, and start one-to-one conversations.
          </p>
        </div>

        {/* Search input */}
        <div className="relative mt-6 max-w-xl">
          <Search className="absolute left-4 top-3.5 text-gray-400" size={17} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, role, or skill..."
            className="w-full rounded-2xl border border-[#dce3dc] bg-white py-3 pl-11 pr-4 text-sm outline-none focus:border-[#17352f]"
          />
        </div>

        {/* Directory Grid */}
        <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {loading ? (
            [1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="h-44 animate-pulse rounded-[22px] bg-[#dfe9e2]" />
            ))
          ) : filteredUsers.length === 0 ? (
            <Card className="col-span-full p-10 text-center text-xs text-[#718078]">
              No team members match your search.
            </Card>
          ) : (
            filteredUsers.map((u) => (
              <Link key={u._id} to={`/user/${u._id}`}>
                <Card className="group p-5 transition hover:-translate-y-0.5 hover:shadow-lg">
                  <div className="flex items-start gap-3">
                    <Avatar user={u} size={48} online={u.status === "online"} />
                    <div className="min-w-0 flex-1">
                      <h3 className="truncate font-black text-[#173d32]">{u.name}</h3>
                      <p className="truncate text-xs text-gray-500">@{u.username}</p>
                      <p className="mt-0.5 truncate text-[11px] font-bold text-[#5e4caa]">
                        {u.jobTitle || "Team member"}
                      </p>
                    </div>
                  </div>

                  <p className="mt-3 line-clamp-2 text-xs text-[#66736d]">
                    {u.bio || "Available for collaboration."}
                  </p>

                  <div className="mt-3 flex items-center justify-between border-t border-[#edf0ec] pt-3">
                    <div className="flex flex-wrap gap-1">
                      {(u.skills || []).slice(0, 2).map((s) => (
                        <Pill key={s}>{s}</Pill>
                      ))}
                    </div>

                    <button
                      onClick={(e) => startDirectMessage(u._id, e)}
                      className="inline-flex items-center gap-1 rounded-xl bg-[#17352f] px-3 py-1.5 text-[11px] font-bold text-white transition hover:bg-[#205746]"
                    >
                      <MessageCircle size={13} />
                      <span>Chat</span>
                    </button>
                  </div>
                </Card>
              </Link>
            ))
          )}
        </div>
      </div>
    </Layout>
  );
}