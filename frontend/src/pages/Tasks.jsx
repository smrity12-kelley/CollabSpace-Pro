import { useEffect, useMemo, useState, useRef } from "react";
import {
  CalendarDays,
  CheckSquare,
  CircleDot,
  Clock3,
  Plus,
  Trash2,
  Search,
  Filter,
  MessageSquare,
  Send,
  X,
  Pencil,
  AlertCircle,
  Users,
} from "lucide-react";
import api from "../services/api";
import { Avatar, Card, Layout, Pill, SectionLabel } from "../components";
import { getSocket } from "../socket";
import { useAuth } from "../context";

const columns = [
  ["todo", "Todo", "bg-[#edf3ef]", "text-[#39705c]"],
  ["in_progress", "In progress", "bg-[#e7e3fb]", "text-[#5e4caa]"],
  ["review", "Review", "bg-[#fff0d0]", "text-[#a16b21]"],
  ["done", "Done", "bg-[#dff1e7]", "text-[#39705c]"],
];

const priorities = {
  low: "text-[#71807a]",
  medium: "text-[#39705c]",
  high: "text-[#a16b21]",
  urgent: "text-[#5e4caa]",
};

export default function Tasks() {
  const { user } = useAuth();
  const [workspaces, setWorkspaces] = useState([]);
  const [selectedWorkspace, setSelectedWorkspace] = useState("");
  const [tasks, setTasks] = useState([]);
  const [workspaceMembers, setWorkspaceMembers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Search & Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [assigneeFilter, setAssigneeFilter] = useState("all");

  // Create Task Modal
  const [createModal, setCreateModal] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newPriority, setNewPriority] = useState("medium");
  const [newAssignee, setNewAssignee] = useState("");
  const [newDueDate, setNewDueDate] = useState("");

  // Task Detail / Edit Modal
  const [activeTask, setActiveTask] = useState(null);
  const [commentText, setCommentText] = useState("");

  // Load Workspaces on mount
  useEffect(() => {
    api
      .get("/workspaces")
      .then((res) => {
        const items = res.data.workspaces || [];
        setWorkspaces(items);
        if (items.length > 0) {
          setSelectedWorkspace(items[0]._id);
        }
      })
      .catch(() => setError("Workspaces could not be loaded."));
  }, []);

  // Load Tasks and Members when workspace changes
  useEffect(() => {
    if (!selectedWorkspace) return;
    setLoading(true);

    Promise.all([
      api.get(`/tasks/${selectedWorkspace}`),
      api.get(`/workspaces/${selectedWorkspace}`),
    ])
      .then(([tasksRes, wsRes]) => {
        setTasks(tasksRes.data.tasks || []);
        setWorkspaceMembers(wsRes.data.workspace?.members || []);
      })
      .catch(() => setError("Tasks could not be loaded."))
      .finally(() => setLoading(false));

    // Socket real-time task sync
    const socket = getSocket();
    socket.emit("workspace:join", selectedWorkspace);

    const handleTaskCreated = (newTask) => {
      setTasks((prev) => (prev.some((t) => t._id === newTask._id) ? prev : [newTask, ...prev]));
    };

    const handleTaskUpdated = (updatedTask) => {
      setTasks((prev) => prev.map((t) => (t._id === updatedTask._id ? updatedTask : t)));
      setActiveTask((curr) => (curr && curr._id === updatedTask._id ? updatedTask : curr));
    };

    const handleTaskDeleted = ({ taskId }) => {
      setTasks((prev) => prev.filter((t) => t._id !== taskId));
      setActiveTask((curr) => (curr && curr._id === taskId ? null : curr));
    };

    socket.on("task:created", handleTaskCreated);
    socket.on("task:updated", handleTaskUpdated);
    socket.on("task:deleted", handleTaskDeleted);

    return () => {
      socket.emit("workspace:leave", selectedWorkspace);
      socket.off("task:created", handleTaskCreated);
      socket.off("task:updated", handleTaskUpdated);
      socket.off("task:deleted", handleTaskDeleted);
    };
  }, [selectedWorkspace]);

  // Create Task
  async function handleCreateTask(e) {
    e.preventDefault();
    if (!newTitle.trim() || !selectedWorkspace) return;

    try {
      const payload = {
        title: newTitle.trim(),
        description: newDesc.trim(),
        priority: newPriority,
        assignee: newAssignee || null,
        dueDate: newDueDate || null,
        status: "todo",
      };

      const res = await api.post(`/tasks/${selectedWorkspace}`, payload);
      setTasks((prev) => [res.data.task, ...prev]);

      // Reset
      setNewTitle("");
      setNewDesc("");
      setNewPriority("medium");
      setNewAssignee("");
      setNewDueDate("");
      setCreateModal(false);
    } catch (err) {
      setError(err.response?.data?.message || "Task could not be created.");
    }
  }

  // Update Task Status
  async function updateStatus(task, status) {
    try {
      const res = await api.put(`/tasks/${task._id}`, { status });
      setTasks((prev) =>
        prev.map((t) => (t._id === task._id ? { ...t, ...res.data.task, status } : t))
      );
      if (activeTask?._id === task._id) {
        setActiveTask((prev) => ({ ...prev, ...res.data.task, status }));
      }
    } catch {
      setError("Task status could not be updated.");
    }
  }

  // Delete Task
  async function removeTask(task) {
    if (!window.confirm(`Delete task "${task.title}"?`)) return;
    try {
      await api.delete(`/tasks/${task._id}`);
      setTasks((prev) => prev.filter((t) => t._id !== task._id));
      if (activeTask?._id === task._id) setActiveTask(null);
    } catch {
      setError("Task could not be deleted.");
    }
  }

  // Add Comment to active task
  async function handleAddComment(e) {
    e.preventDefault();
    if (!commentText.trim() || !activeTask?._id) return;

    try {
      const res = await api.post(`/tasks/${activeTask._id}/comments`, {
        text: commentText.trim(),
      });
      const updated = res.data.task;
      setActiveTask(updated);
      setTasks((prev) => prev.map((t) => (t._id === updated._id ? updated : t)));
      setCommentText("");
    } catch (err) {
      alert(err.response?.data?.message || "Failed to add comment.");
    }
  }

  // Filter tasks
  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (
        searchQuery.trim() &&
        !t.title?.toLowerCase().includes(searchQuery.toLowerCase()) &&
        !t.description?.toLowerCase().includes(searchQuery.toLowerCase())
      ) {
        return false;
      }
      if (priorityFilter !== "all" && t.priority !== priorityFilter) {
        return false;
      }
      if (assigneeFilter !== "all") {
        if (assigneeFilter === "unassigned" && t.assignee) return false;
        if (assigneeFilter !== "unassigned" && t.assignee?._id !== assigneeFilter) {
          return false;
        }
      }
      return true;
    });
  }, [tasks, searchQuery, priorityFilter, assigneeFilter]);

  // Group by status
  const groupedTasks = useMemo(() => {
    return columns.reduce((res, [status]) => {
      res[status] = filteredTasks.filter((t) => (t.status || "todo") === status);
      return res;
    }, {});
  }, [filteredTasks]);

  return (
    <Layout>
      <div className="mx-auto max-w-[1480px] px-4 py-6 sm:px-6 sm:py-9">
        {/* Header & Controls */}
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
          <div>
            <SectionLabel>Planning workspace</SectionLabel>
            <h1 className="text-3xl font-black tracking-[-.045em] text-[#17352f] sm:text-4xl">
              Team Tasks
            </h1>
            <p className="mt-1.5 text-xs text-[#71807a]">
              Manage task flow, due dates, and teammate assignments in real time.
            </p>
          </div>

          {/* Workspace Select & New Task Button */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedWorkspace}
              onChange={(e) => setSelectedWorkspace(e.target.value)}
              className="rounded-xl border border-[#dce5df] bg-[#fcfdf9] px-3.5 py-2.5 text-xs font-bold text-[#30483f] outline-none focus:border-[#153b32]"
            >
              {workspaces.map((ws) => (
                <option key={ws._id} value={ws._id}>
                  {ws.name}
                </option>
              ))}
            </select>

            <button
              onClick={() => setCreateModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#153b32] px-4 py-2.5 text-xs font-black text-white shadow-sm transition hover:bg-[#205746]"
            >
              <Plus size={16} />
              <span>Create Task</span>
            </button>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="mt-6 flex flex-wrap items-center gap-2 rounded-2xl border border-[#dce5df] bg-white p-3">
          <div className="flex flex-1 items-center gap-2 rounded-xl bg-[#f8f9f6] px-3 py-2 text-xs">
            <Search size={15} className="text-[#8a958f]" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search tasks..."
              className="w-full bg-transparent outline-none placeholder:text-[#9aa49e]"
            />
            {searchQuery && (
              <button onClick={() => setSearchQuery("")} className="text-[#8a958f]">
                <X size={13} />
              </button>
            )}
          </div>

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="rounded-xl border border-[#dce5df] bg-white px-3 py-2 text-xs font-bold text-[#30483f] outline-none"
          >
            <option value="all">All Priorities</option>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="urgent">Urgent</option>
          </select>

          <select
            value={assigneeFilter}
            onChange={(e) => setAssigneeFilter(e.target.value)}
            className="rounded-xl border border-[#dce5df] bg-white px-3 py-2 text-xs font-bold text-[#30483f] outline-none"
          >
            <option value="all">All Assignees</option>
            <option value="unassigned">Unassigned</option>
            {workspaceMembers.map((m) => {
              const u = m.user || m;
              return (
                <option key={u._id} value={u._id}>
                  {u.name}
                </option>
              );
            })}
          </select>
        </div>

        {error && (
          <div className="mt-4 flex items-center justify-between rounded-xl bg-red-50 p-3 text-xs font-bold text-red-700">
            <span>{error}</span>
            <button onClick={() => setError("")}>×</button>
          </div>
        )}

        {/* Kanban Board Columns */}
        <div className="mt-7 grid gap-4 overflow-x-auto pb-6 md:grid-cols-2 xl:grid-cols-4">
          {columns.map(([status, label, tone, accent]) => (
            <section key={status} className="min-w-[270px]">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className={`grid h-7 w-7 place-items-center rounded-lg ${tone} ${accent}`}>
                    <CircleDot size={15} />
                  </span>
                  <h2 className="text-sm font-black text-[#30483f]">{label}</h2>
                  <span className="text-xs font-bold text-[#9aa59f]">
                    {groupedTasks[status]?.length || 0}
                  </span>
                </div>
              </div>

              <div className="min-h-[260px] space-y-3 rounded-2xl bg-[#eaf0eb]/70 p-3">
                {loading ? (
                  [1, 2].map((i) => <div key={i} className="h-28 animate-pulse rounded-xl bg-[#dfe9e2]" />)
                ) : groupedTasks[status]?.length ? (
                  groupedTasks[status].map((task) => (
                    <TaskCard
                      key={task._id}
                      task={task}
                      onStatus={updateStatus}
                      onDelete={removeTask}
                      onClick={() => setActiveTask(task)}
                    />
                  ))
                ) : (
                  <div className="flex min-h-[190px] items-center justify-center rounded-xl border border-dashed border-[#cfdcd3] p-4 text-center text-xs font-bold text-[#93a099]">
                    No tasks in {label.toLowerCase()}
                  </div>
                )}
              </div>
            </section>
          ))}
        </div>
      </div>

      {/* Modal: Create Task */}
      {createModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-[26px] bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-xl font-black text-[#173d32]">Create New Task</h2>
              <button onClick={() => setCreateModal(false)} className="rounded-xl p-2 hover:bg-[#f0f3ef]">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateTask} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-bold text-[#30483f]">Task Title</label>
                <input
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g. Design authentication workflow"
                  className="w-full rounded-xl border border-[#d8dfd9] p-3 text-sm outline-none focus:border-[#173d32]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[#30483f]">Description</label>
                <textarea
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="Provide details or acceptance criteria..."
                  rows={3}
                  className="w-full resize-none rounded-xl border border-[#d8dfd9] p-3 text-sm outline-none focus:border-[#173d32]"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#30483f]">Priority</label>
                  <select
                    value={newPriority}
                    onChange={(e) => setNewPriority(e.target.value)}
                    className="w-full rounded-xl border border-[#d8dfd9] bg-white p-2.5 text-xs outline-none focus:border-[#173d32]"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-[#30483f]">Assignee</label>
                  <select
                    value={newAssignee}
                    onChange={(e) => setNewAssignee(e.target.value)}
                    className="w-full rounded-xl border border-[#d8dfd9] bg-white p-2.5 text-xs outline-none focus:border-[#173d32]"
                  >
                    <option value="">Unassigned</option>
                    {workspaceMembers.map((m) => {
                      const u = m.user || m;
                      return (
                        <option key={u._id} value={u._id}>
                          {u.name}
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-[#30483f]">Due Date</label>
                  <input
                    type="date"
                    value={newDueDate}
                    onChange={(e) => setNewDueDate(e.target.value)}
                    className="w-full rounded-xl border border-[#d8dfd9] bg-white p-2.5 text-xs outline-none focus:border-[#173d32]"
                  />
                </div>
              </div>

              <div className="flex gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setCreateModal(false)}
                  className="flex-1 rounded-xl border border-[#d8dfd9] py-2.5 text-xs font-bold text-[#526159] hover:bg-[#f5f6f3]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 rounded-xl bg-[#173d32] py-2.5 text-xs font-black text-white hover:bg-[#245747]"
                >
                  Create Task
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Task Detail & Comments */}
      {activeTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-[28px] bg-white shadow-2xl">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-[#edf0ec] p-5">
              <div className="flex items-center gap-2">
                <CheckSquare size={18} className="text-[#5e4caa]" />
                <span className="text-xs font-black uppercase tracking-wider text-[#718078]">
                  Task Details
                </span>
              </div>
              <button
                onClick={() => setActiveTask(null)}
                className="rounded-xl p-2 text-[#718078] hover:bg-[#f0f3ef]"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              <div>
                <h2 className="text-xl font-black text-[#173d32]">{activeTask.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-[#526159]">
                  {activeTask.description || "No description provided."}
                </p>
              </div>

              {/* Status & Priority Row */}
              <div className="flex flex-wrap items-center gap-3 border-y border-[#edf0ec] py-4">
                <div>
                  <span className="mb-1 block text-[10px] font-bold uppercase text-[#718078]">
                    Status
                  </span>
                  <select
                    value={activeTask.status}
                    onChange={(e) => updateStatus(activeTask, e.target.value)}
                    className="rounded-xl border border-[#d8dfd9] bg-[#f8f9f6] px-3 py-1.5 text-xs font-bold text-[#173d32]"
                  >
                    <option value="todo">Todo</option>
                    <option value="in_progress">In Progress</option>
                    <option value="review">Review</option>
                    <option value="done">Done</option>
                  </select>
                </div>

                <div>
                  <span className="mb-1 block text-[10px] font-bold uppercase text-[#718078]">
                    Priority
                  </span>
                  <span
                    className={`inline-block rounded-xl bg-[#f0f3ef] px-3 py-1.5 text-xs font-black uppercase ${
                      priorities[activeTask.priority]
                    }`}
                  >
                    {activeTask.priority}
                  </span>
                </div>

                {activeTask.dueDate && (
                  <div>
                    <span className="mb-1 block text-[10px] font-bold uppercase text-[#718078]">
                      Due Date
                    </span>
                    <span className="inline-block rounded-xl bg-[#f0f3ef] px-3 py-1.5 text-xs font-bold text-[#30483f]">
                      {new Date(activeTask.dueDate).toLocaleDateString([], {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </span>
                  </div>
                )}

                {activeTask.assignee && (
                  <div>
                    <span className="mb-1 block text-[10px] font-bold uppercase text-[#718078]">
                      Assignee
                    </span>
                    <div className="flex items-center gap-2 rounded-xl bg-[#f0f3ef] px-3 py-1.5 text-xs font-bold text-[#30483f]">
                      <Avatar user={activeTask.assignee} size={20} />
                      <span>{activeTask.assignee.name}</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Comments Section */}
              <div>
                <div className="mb-3 flex items-center gap-2">
                  <MessageSquare size={16} className="text-[#173d32]" />
                  <h3 className="text-sm font-black text-[#173d32]">
                    Comments ({(activeTask.comments || []).length})
                  </h3>
                </div>

                <div className="space-y-3">
                  {(activeTask.comments || []).map((comm, idx) => (
                    <div key={idx} className="flex items-start gap-3 rounded-xl bg-[#f8f9f6] p-3 text-xs">
                      <Avatar user={comm.user} size={30} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-[#173d32]">{comm.user?.name}</span>
                          <span className="text-[10px] text-[#8a958f]">
                            {new Date(comm.createdAt).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                        </div>
                        <p className="mt-1 text-[#526159]">{comm.text}</p>
                      </div>
                    </div>
                  ))}

                  {(activeTask.comments || []).length === 0 && (
                    <p className="text-xs text-[#8a958f]">No comments on this task yet.</p>
                  )}
                </div>

                {/* Add Comment Input */}
                <form onSubmit={handleAddComment} className="mt-4 flex gap-2">
                  <input
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    placeholder="Write a comment..."
                    className="flex-1 rounded-xl border border-[#d8dfd9] px-3 py-2 text-xs outline-none focus:border-[#173d32]"
                  />
                  <button
                    type="submit"
                    disabled={!commentText.trim()}
                    className="rounded-xl bg-[#173d32] px-4 py-2 text-xs font-bold text-white disabled:opacity-40"
                  >
                    Post
                  </button>
                </form>
              </div>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}

// Subcomponent: TaskCard
function TaskCard({ task, onStatus, onDelete, onClick }) {
  const nextStatus =
    columns[(columns.findIndex(([status]) => status === task.status) + 1) % columns.length]?.[0];

  return (
    <Card
      onClick={onClick}
      className="group cursor-pointer p-4 transition hover:-translate-y-0.5 hover:shadow-md"
    >
      <div className="flex items-start gap-2">
        <CheckSquare size={16} className="mt-0.5 shrink-0 text-[#5e4caa]" />
        <h3 className="min-w-0 flex-1 text-sm font-bold leading-5 text-[#30483f]">
          {task.title}
        </h3>
        <button
          onClick={(e) => {
            e.stopPropagation();
            onDelete(task);
          }}
          className="rounded-lg p-1 text-[#a3aea8] opacity-0 transition hover:bg-red-50 hover:text-red-700 group-hover:opacity-100"
          title="Delete task"
        >
          <Trash2 size={14} />
        </button>
      </div>

      <div className="mt-3 flex items-center justify-between">
        <span
          className={`text-[10px] font-black uppercase tracking-wider ${
            priorities[task.priority] || priorities.medium
          }`}
        >
          {task.priority || "medium"}
        </span>

        {task.assignee ? (
          <Avatar
            user={task.assignee}
            size={24}
            online={task.assignee.status === "online"}
          />
        ) : (
          <span className="text-[#a2ada6]">
            <Clock3 size={15} />
          </span>
        )}
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-[#edf1ed] pt-2.5 text-[10px] font-bold text-[#97a29c]">
        <span className="flex items-center gap-1">
          <CalendarDays size={12} />
          {task.dueDate
            ? new Date(task.dueDate).toLocaleDateString([], {
                month: "short",
                day: "numeric",
              })
            : "No due date"}
        </span>

        <div className="flex items-center gap-2">
          {(task.comments || []).length > 0 && (
            <span className="flex items-center gap-0.5 text-[#718078]">
              <MessageSquare size={11} />
              {task.comments.length}
            </span>
          )}

          {task.status !== "done" && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onStatus(task, nextStatus);
              }}
              className="text-[#5e4caa] opacity-0 transition group-hover:opacity-100 hover:underline"
            >
              Move next
            </button>
          )}
        </div>
      </div>
    </Card>
  );
}