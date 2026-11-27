import { useState } from "react";
import {
  Search as SearchIcon,
  MessageCircle,
  Hash,
  User,
  CheckSquare,
  FileText,
  Briefcase,
  ExternalLink,
  Download,
  X,
} from "lucide-react";
import api from "../services/api";
import { Link, useNavigate } from "react-router-dom";
import { Avatar, Card, Layout, Pill } from "../components";

export default function Search() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState(null);
  const [filter, setFilter] = useState("all");
  const [searching, setSearching] = useState(false);
  const navigate = useNavigate();

  async function handleSearch(e) {
    e?.preventDefault();
    if (query.trim().length < 2) return;

    setSearching(true);
    try {
      const res = await api.get("/search", { params: { q: query.trim() } });
      setResults(res.data);
    } catch (err) {
      console.error("Search error:", err);
    } finally {
      setSearching(false);
    }
  }

  const counts = {
    all:
      (results?.users?.length || 0) +
      (results?.channels?.length || 0) +
      (results?.workspaces?.length || 0) +
      (results?.messages?.length || 0) +
      (results?.tasks?.length || 0) +
      (results?.files?.length || 0),
    people: results?.users?.length || 0,
    channels: results?.channels?.length || 0,
    workspaces: results?.workspaces?.length || 0,
    messages: results?.messages?.length || 0,
    tasks: results?.tasks?.length || 0,
    files: results?.files?.length || 0,
  };

  return (
    <Layout>
      <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-9">
        <div>
          <h1 className="text-3xl font-black text-[#173d32] sm:text-4xl">Global Search</h1>
          <p className="mt-1 text-xs text-[#718078]">
            Find messages, channels, teammates, tasks, shared files, and workspaces.
          </p>
        </div>

        {/* Search Input Form */}
        <form onSubmit={handleSearch} className="mt-6 flex gap-2">
          <div className="flex flex-1 items-center gap-2.5 rounded-2xl border border-[#dce3dc] bg-white px-4 py-1 shadow-sm">
            <SearchIcon size={18} className="text-[#8a958f]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Type to search anything across CollabSpace..."
              className="w-full py-3 text-sm outline-none placeholder:text-[#9aa49e]"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setResults(null);
                }}
                className="text-[#8a958f]"
              >
                <X size={16} />
              </button>
            )}
          </div>
          <button
            type="submit"
            disabled={searching || query.trim().length < 2}
            className="rounded-2xl bg-[#17352f] px-6 text-xs font-black text-white transition hover:bg-[#205746] disabled:opacity-40"
          >
            {searching ? "Searching..." : "Search"}
          </button>
        </form>

        {/* Results Sections */}
        {results && (
          <div className="mt-6 space-y-6">
            {/* Filter Tabs */}
            <div className="flex flex-wrap gap-2 border-b border-[#dce3dc] pb-3">
              {[
                ["all", `All (${counts.all})`],
                ["people", `People (${counts.people})`],
                ["channels", `Channels (${counts.channels})`],
                ["workspaces", `Workspaces (${counts.workspaces})`],
                ["messages", `Messages (${counts.messages})`],
                ["tasks", `Tasks (${counts.tasks})`],
                ["files", `Files (${counts.files})`],
              ].map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setFilter(key)}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
                    filter === key
                      ? "bg-[#17352f] text-white shadow-sm"
                      : "text-[#718078] hover:bg-white"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {counts.all === 0 ? (
              <Card className="p-10 text-center text-xs text-[#718078]">
                <p className="font-bold text-sm text-[#173d32]">No results found for "{query}"</p>
                <p className="mt-1">Try checking for spelling or using different keywords.</p>
              </Card>
            ) : (
              <div className="space-y-6">
                {/* People */}
                {(filter === "all" || filter === "people") && (results.users || []).length > 0 && (
                  <section>
                    <h2 className="text-sm font-black text-[#173d32] uppercase tracking-wider">
                      People
                    </h2>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      {results.users.map((u) => (
                        <Link to={`/user/${u._id}`} key={u._id}>
                          <Card className="flex items-center gap-3 p-3.5 transition hover:shadow-md">
                            <Avatar user={u} size={40} online={u.status === "online"} />
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-xs font-bold text-[#173d32]">{u.name}</p>
                              <p className="truncate text-[11px] text-[#718078]">
                                @{u.username} • {u.jobTitle || "Team member"}
                              </p>
                            </div>
                            <ExternalLink size={14} className="text-[#8a958f]" />
                          </Card>
                        </Link>
                      ))}
                    </div>
                  </section>
                )}

                {/* Channels */}
                {(filter === "all" || filter === "channels") &&
                  (results.channels || []).length > 0 && (
                    <section>
                      <h2 className="text-sm font-black text-[#173d32] uppercase tracking-wider">
                        Channels
                      </h2>
                      <div className="mt-3 grid gap-3 sm:grid-cols-2">
                        {results.channels.map((ch) => (
                          <Link to={`/workspace/${ch.workspace?._id || ch.workspace}`} key={ch._id}>
                            <Card className="flex items-center gap-3 p-3.5 transition hover:shadow-md">
                              <span className="grid h-8 w-8 place-items-center rounded-xl bg-[#edf0eb] text-[#173d32]">
                                <Hash size={16} />
                              </span>
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-xs font-bold text-[#173d32]">
                                  #{ch.name}
                                </p>
                                <p className="truncate text-[11px] text-[#718078]">
                                  {ch.description || `In ${ch.workspace?.name || "workspace"}`}
                                </p>
                              </div>
                              <ExternalLink size={14} className="text-[#8a958f]" />
                            </Card>
                          </Link>
                        ))}
                      </div>
                    </section>
                  )}

                {/* Workspaces */}
                {(filter === "all" || filter === "workspaces") &&
                  (results.workspaces || []).length > 0 && (
                    <section>
                      <h2 className="text-sm font-black text-[#173d32] uppercase tracking-wider">
                        Workspaces
                      </h2>
                      <div className="mt-3 grid gap-3 sm:grid-cols-2">
                        {results.workspaces.map((ws) => (
                          <Link to={`/workspace/${ws._id}`} key={ws._id}>
                            <Card className="flex items-center gap-3 p-3.5 transition hover:shadow-md">
                              <span className="grid h-8 w-8 place-items-center rounded-xl bg-[#17352f] text-xs font-black text-white">
                                {ws.name[0]?.toUpperCase()}
                              </span>
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-xs font-bold text-[#173d32]">
                                  {ws.name}
                                </p>
                                <p className="truncate text-[11px] text-[#718078]">
                                  {ws.description || "Team workspace"}
                                </p>
                              </div>
                              <ExternalLink size={14} className="text-[#8a958f]" />
                            </Card>
                          </Link>
                        ))}
                      </div>
                    </section>
                  )}

                {/* Tasks */}
                {(filter === "all" || filter === "tasks") && (results.tasks || []).length > 0 && (
                  <section>
                    <h2 className="text-sm font-black text-[#173d32] uppercase tracking-wider">
                      Tasks
                    </h2>
                    <div className="mt-3 space-y-2">
                      {results.tasks.map((task) => (
                        <Link to="/tasks" key={task._id}>
                          <Card className="flex items-center justify-between p-3.5 transition hover:shadow-md">
                            <div className="flex items-center gap-3 min-w-0">
                              <CheckSquare size={16} className="text-[#5e4caa]" />
                              <div>
                                <p className="text-xs font-bold text-[#173d32]">{task.title}</p>
                                <p className="text-[10px] text-[#718078]">
                                  {task.workspace?.name} • Priority: {task.priority}
                                </p>
                              </div>
                            </div>
                            <span className="rounded-md bg-[#edf0eb] px-2 py-0.5 text-[10px] font-bold uppercase text-[#30483f]">
                              {task.status || "todo"}
                            </span>
                          </Card>
                        </Link>
                      ))}
                    </div>
                  </section>
                )}

                {/* Messages */}
                {(filter === "all" || filter === "messages") &&
                  (results.messages || []).length > 0 && (
                    <section>
                      <h2 className="text-sm font-black text-[#173d32] uppercase tracking-wider">
                        Messages
                      </h2>
                      <div className="mt-3 space-y-2">
                        {results.messages.map((m) => {
                          const targetPath = m.channel
                            ? `/workspace/${m.channel.workspace || m.channel._id}`
                            : `/messages`;

                          return (
                            <Link to={targetPath} key={m._id}>
                              <Card className="flex items-start gap-3 p-3.5 transition hover:shadow-md">
                                <Avatar user={m.sender} size={34} />
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center justify-between">
                                    <span className="text-xs font-bold text-[#173d32]">
                                      {m.sender?.name}
                                    </span>
                                    <span className="text-[10px] text-[#8a958f]">
                                      {m.channel?.name ? `#${m.channel.name}` : "Direct message"}
                                    </span>
                                  </div>
                                  <p className="mt-1 text-xs text-[#526159] leading-relaxed">
                                    {m.text}
                                  </p>
                                </div>
                              </Card>
                            </Link>
                          );
                        })}
                      </div>
                    </section>
                  )}

                {/* Shared Files */}
                {(filter === "all" || filter === "files") && (results.files || []).length > 0 && (
                  <section>
                    <h2 className="text-sm font-black text-[#173d32] uppercase tracking-wider">
                      Shared Files
                    </h2>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      {results.files.map((file, i) => (
                        <a
                          key={i}
                          href={file.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          download
                          className="flex items-center gap-3 rounded-2xl border border-[#dce3dc] bg-white p-3.5 shadow-xs transition hover:bg-[#f8f9f6]"
                        >
                          <FileText size={18} className="text-[#173d32]" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-bold text-[#173d32]">
                              {file.name || "File"}
                            </p>
                            <p className="text-[10px] text-[#718078]">
                              Shared by {file.sender?.name || "Member"}
                            </p>
                          </div>
                          <Download size={14} className="text-[#8a958f]" />
                        </a>
                      ))}
                    </div>
                  </section>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </Layout>
  );
}