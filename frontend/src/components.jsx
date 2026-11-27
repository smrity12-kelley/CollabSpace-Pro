import { Link, NavLink, useNavigate, useLocation } from "react-router-dom";
import { Bell, Home, LogOut, MessageCircle, Plus, Search, Settings, Users, X, CheckSquare, BarChart3, Command } from "lucide-react";
import { useEffect, useState } from "react";
import { useAuth } from "./context";
import api from "./services/api";
import { getSocket } from "./socket";

export function Avatar({ user, size = 40, online = false }) {
  const initials = (user?.name || "?").split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase();
  return <span className="relative inline-flex shrink-0"><span style={{ width: size, height: size }} className="grid place-items-center overflow-hidden rounded-[38%] bg-[#d8eee4] font-bold text-[#245c4b]">{user?.avatar ? <img src={user.avatar} alt={user.name || "Profile"} className="h-full w-full object-cover" /> : initials}</span>{online && <i className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white bg-[#52c789]" />}</span>;
}

const navItems = [
  [Home, "Dashboard", "/dashboard"],
  [Users, "Workspaces", "/workspaces"],
  [MessageCircle, "Messages", "/messages"],
  [CheckSquare, "Tasks", "/tasks"],
  [Settings, "Settings", "/settings"],
];

export function Layout({ children, unread: unreadProp }) {
  const { user, logout } = useAuth();
  const [commandOpen, setCommandOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(unreadProp || 0);
  const location = useLocation();

  useEffect(() => {
    let active = true;

    // Load unread count
    api
      .get("/notifications/unread-count")
      .then((res) => {
        if (active && res.data?.unreadCount !== undefined) {
          setUnreadCount(res.data.unreadCount);
        }
      })
      .catch(() => {});

    // Listen for new notifications
    const socket = getSocket();
    const handleNewNotif = () => {
      setUnreadCount((prev) => prev + 1);
    };

    socket.on("notification:new", handleNewNotif);

    return () => {
      active = false;
      socket.off("notification:new", handleNewNotif);
    };
  }, [location.pathname]);

  useEffect(() => {
    if (unreadProp !== undefined) setUnreadCount(unreadProp);
  }, [unreadProp]);

  useEffect(() => {
    const onKeyDown = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandOpen(true);
      }
      if (event.key === "Escape") setCommandOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div className="min-h-screen bg-[#f4f6f1] page-reveal">
      <header className="sticky top-0 z-40 border-b border-[#dce5df]/90 bg-[#f9fbf7]/90 backdrop-blur-xl">
        <div className="mx-auto flex h-[78px] max-w-[1480px] items-center gap-5 px-4 sm:px-6">
          <Link to="/dashboard" className="group flex shrink-0 items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-[14px] bg-[#153b32] text-lg font-black text-[#d8f4e9] shadow-[0_8px_18px_rgba(21,59,50,.18)] transition-transform group-hover:rotate-6">
              C
            </span>
            <span className="hidden text-[17px] font-black tracking-[-.04em] text-[#153b32] sm:block">
              Collab<span className="text-[#e7e3fb]">Space</span>
            </span>
          </Link>
          <nav className="hidden items-center gap-1 md:flex">
            {navItems.map(([Icon, label, to]) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  `group flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-[13px] font-bold transition-all ${
                    isActive
                      ? "bg-[#153b32] text-white shadow-[0_8px_20px_rgba(21,59,50,.16)]"
                      : "text-[#738079] hover:bg-white hover:text-[#153b32]"
                  }`
                }
              >
                <Icon size={16} strokeWidth={2.3} />
                {label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
            <button
              onClick={() => setCommandOpen(true)}
              aria-label="Open command palette"
              className="group hidden items-center gap-2 rounded-xl border border-transparent px-3 py-2.5 text-[#71807a] transition hover:border-[#dce5df] hover:bg-white sm:flex"
            >
              <Search size={17} />
              <span className="hidden text-xs font-bold lg:block">Search</span>
              <kbd className="hidden rounded-md bg-[#eef2ee] px-1.5 py-0.5 text-[10px] font-bold text-[#89968f] lg:block">
                ⌘ K
              </kbd>
            </button>
            <button
              onClick={() => setCommandOpen(true)}
              aria-label="Open command palette"
              className="rounded-xl p-2.5 text-[#71807a] hover:bg-white sm:hidden"
            >
              <Search size={18} />
            </button>
            <Link
              to="/notifications"
              aria-label="Notifications"
              className="relative rounded-xl p-2.5 text-[#71807a] transition hover:bg-white hover:text-[#153b32]"
            >
              <Bell size={18} />
              {unreadCount > 0 && (
                <b className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-[#153b32] px-1 text-[9px] text-white">
                  {unreadCount}
                </b>
              )}
            </Link>
            <Link
              to="/profile"
              className="ml-1 hidden items-center gap-2 rounded-xl p-1.5 pr-3 transition hover:bg-white sm:flex"
            >
              <Avatar user={user} size={34} online={user?.status === "online"} />
              <span className="max-w-28 truncate text-xs font-bold text-[#30483f]">
                {user?.name}
              </span>
            </Link>
            <button
              onClick={logout}
              aria-label="Log out"
              className="rounded-xl p-2.5 text-[#9b6559] transition hover:bg-[#fff0eb]"
            >
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </header>
      <main>{children}</main>
      <CommandPalette open={commandOpen} onClose={() => setCommandOpen(false)} />
      <nav className="fixed bottom-4 left-1/2 z-40 flex -translate-x-1/2 items-center gap-1 rounded-2xl border border-[#dce5df] bg-[#fcfdf9]/90 p-1.5 shadow-[0_14px_40px_rgba(21,59,50,.16)] backdrop-blur-xl md:hidden">
        {navItems.map(([Icon, label, to]) => (
          <NavLink
            key={to}
            to={to}
            aria-label={label}
            className={({ isActive }) =>
              `rounded-xl p-3 transition ${
                isActive ? "bg-[#153b32] text-white" : "text-[#71807a]"
              }`
            }
          >
            <Icon size={19} />
          </NavLink>
        ))}
        <Link to="/profile" aria-label="Profile" className="rounded-xl p-1.5">
          <Avatar user={user} size={30} online={user?.status === "online"} />
        </Link>
      </nav>
    </div>
  );
}

function CommandPalette({ open, onClose }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const commands = [[Home, "Go to Dashboard", "/dashboard"], [MessageCircle, "Open Messages", "/messages"], [CheckSquare, "Open Tasks", "/tasks"], [BarChart3, "View Analytics", "/analytics"], [Bell, "Open Notifications", "/notifications"], [Users, "Find People", "/directory"], [Settings, "Open Settings", "/settings"], [Search, "Search everything", "/search"]];
  useEffect(() => { if (open) { setQuery(""); setTimeout(() => document.getElementById("command-search")?.focus(), 0); } }, [open]);
  if (!open) return null;
  const filtered = commands.filter(([, label]) => label.toLowerCase().includes(query.toLowerCase()));
  function go(path) { onClose(); navigate(path); }
  return <div className="fixed inset-0 z-[70] flex items-start justify-center bg-[#153b32]/30 p-4 pt-[14vh] backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><div role="dialog" aria-modal="true" aria-label="Command palette" className="w-full max-w-xl overflow-hidden rounded-2xl border border-[#dce5df] bg-[#fcfdf9] shadow-[0_25px_80px_rgba(21,59,50,.22)]"><div className="flex items-center gap-3 border-b border-[#e5ebe6] px-4"><Command size={18} className="text-[#e7e3fb]" /><input id="command-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search messages, people, channels..." className="h-14 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-[#9aa7a0]" /><button onClick={onClose} aria-label="Close command palette" className="rounded-lg p-1.5 text-[#89958f] hover:bg-[#eef3ef]"><X size={16} /></button></div><div className="p-2">{filtered.length ? filtered.map(([Icon, label, path]) => <button key={path} onClick={() => go(path)} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-bold text-[#365047] transition hover:bg-[#eaf4ee] hover:text-[#153b32]"><span className="grid h-8 w-8 place-items-center rounded-lg bg-[#eff5f0] text-[#39705c]"><Icon size={16} /></span>{label}<span className="ml-auto text-[10px] font-bold text-[#a0aaa4]">Enter</span></button>) : <p className="px-3 py-8 text-center text-sm text-[#89958f]">No matching actions</p>}</div><div className="flex items-center justify-between border-t border-[#e5ebe6] px-4 py-2.5 text-[10px] font-bold text-[#98a39d]"><span>Navigate with search</span><span>ESC to close</span></div></div></div>;
}

export function Card({ children, className = "" }) { return <div className={`rounded-[22px] border border-[#dce5df] bg-[#fcfdf9] shadow-[0_8px_26px_rgba(21,59,50,.035)] ${className}`}>{children}</div>; }
export function Pill({ children }) { return <span className="rounded-full bg-[#e4f3ec] px-2.5 py-1 text-[11px] font-bold text-[#39705c]">{children}</span>; }
export function SectionLabel({ children, action }) { return <div className="mb-4 flex items-center justify-between"><p className="text-[11px] font-black uppercase tracking-[.18em] text-[#e7e3fb]">{children}</p>{action}</div>; }
export function AddButton({ children = "New" }) { return <button className="inline-flex items-center gap-2 rounded-xl bg-[#153b32] px-4 py-2.5 text-xs font-black text-white shadow-[0_8px_18px_rgba(21,59,50,.15)] transition hover:-translate-y-0.5 hover:bg-[#205746]"><Plus size={15} />{children}</button>; }