import { useCallback, useEffect, useState } from "react";
import { CalendarDays, CheckSquare, CircleCheckBig, Clock3, ListTodo, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { listProjects } from "../api/projects.js";
import { getDashboardSummary } from "../api/dashboard.js";
import { createTask, deleteTask, getTask, listTasks, updateTask } from "../api/tasks.js";
import { getApiError } from "../api/http.js";
import { TaskForm } from "../components/EntityForms.jsx";
import { Button, ConfirmDialog, EmptyState, ErrorState, IconButton, LoadingState, Modal, PageHeader, Pagination, PriorityBadge, StatCard, StatusBadge } from "../components/ui.jsx";
import { useToast } from "../context/ToastContext.jsx";
import { PRIORITIES, TASK_STATUSES, formatDate, humanize } from "../lib/constants.js";
import { getId } from "../lib/presentation.js";

const PAGE_SIZE = 12;

export default function TasksPage() {
  const { notify } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [summary, setSummary] = useState(null);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [filters, setFilters] = useState({
    search: searchParams.get("search") || "",
    status: searchParams.get("status") || "",
    priority: "",
    projectId: searchParams.get("projectId") || "",
    assignedMember: "",
    dueAfter: "",
    dueBefore: "",
  });
  const [loading, setLoading] = useState(true);
  const [optionsLoading, setOptionsLoading] = useState(true);
  const [optionsError, setOptionsError] = useState("");
  const [error, setError] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadProjects = useCallback(async () => {
    setOptionsLoading(true);
    setOptionsError("");
    try {
      const result = await listProjects({ page: 1, limit: 100 });
      setProjects(result.projects);
    } catch (requestError) {
      setOptionsError(getApiError(requestError, "Could not load project options."));
    } finally {
      setOptionsLoading(false);
    }
  }, []);

  const loadTasks = useCallback(async (page = pagination.page, nextFilters = filters) => {
    setLoading(true);
    setError("");
    try {
      const result = await listTasks({
        page,
        limit: PAGE_SIZE,
        ...(nextFilters.search ? { search: nextFilters.search } : {}),
        ...(nextFilters.status ? { status: nextFilters.status } : {}),
        ...(nextFilters.priority ? { priority: nextFilters.priority } : {}),
        ...(nextFilters.projectId ? { projectId: nextFilters.projectId } : {}),
        ...(nextFilters.assignedMember ? { assignedMember: nextFilters.assignedMember } : {}),
        ...(nextFilters.dueAfter ? { dueAfter: nextFilters.dueAfter } : {}),
        ...(nextFilters.dueBefore ? { dueBefore: nextFilters.dueBefore } : {}),
      });
      setTasks(result.tasks);
      setPagination(result.pagination);
    } catch (requestError) {
      setError(getApiError(requestError, "Could not load tasks."));
    } finally {
      setLoading(false);
    }
  }, [filters, pagination.page]);

  useEffect(() => { void loadProjects(); }, [loadProjects]);
  useEffect(() => {
    let active = true;
    getDashboardSummary()
      .then(({ summary: result }) => { if (active) setSummary(result); })
      .catch((requestError) => { if (active) notify(getApiError(requestError, "Could not load task metrics."), "error"); });
    return () => { active = false; };
  }, [notify]);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setPagination((current) => ({ ...current, page: 1 }));
      void loadTasks(1, filters);
    }, filters.search ? 250 : 0);
    return () => window.clearTimeout(timer);
  }, [filters]);

  useEffect(() => {
    const taskId = searchParams.get("taskId");
    if (!taskId) return;
    let active = true;
    getTask(taskId)
      .then(({ task }) => {
        if (!active) return;
        setEditing(task);
        setFormOpen(true);
        const next = new URLSearchParams(searchParams);
        next.delete("taskId");
        setSearchParams(next, { replace: true });
      })
      .catch((requestError) => {
        if (active) notify(getApiError(requestError, "Could not open task."), "error");
      });
    return () => { active = false; };
  }, [searchParams, setSearchParams, notify]);

  const updateFilter = (key, value) => setFilters((current) => ({ ...current, [key]: value }));
  const openCreate = () => { setEditing(null); setFormOpen(true); };
  const saveTask = async (input) => {
    if (editing) await updateTask(editing._id, input);
    else await createTask(input);
    setFormOpen(false);
    setEditing(null);
    notify(editing ? "Task updated." : "Task created.");
    await loadTasks(1);
  };

  const removeTask = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteTask(deleteTarget._id);
      setDeleteTarget(null);
      notify("Task deleted.");
      await loadTasks();
    } catch (requestError) {
      notify(getApiError(requestError, "Could not delete task."), "error");
    } finally {
      setDeleting(false);
    }
  };

  const projectNames = new Map(projects.map((project) => [getId(project._id), project.name]));

  if (optionsError) return <ErrorState message={optionsError} onRetry={loadProjects} />;

  return (
    <>
      <PageHeader title="Tasks" description="Assign, prioritize, and track work across your projects." actions={<Button icon={Plus} onClick={openCreate} disabled={!projects.length && optionsLoading}>New task</Button>} />
      {summary && (
        <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Total tasks" value={summary.tasks?.total ?? 0} note="Across your workspace" icon={ListTodo} tone="blue" />
          <StatCard label="In progress" value={(summary.tasks?.byStatus?.in_progress ?? 0) + (summary.tasks?.byStatus?.review ?? 0)} note="Being worked or reviewed" icon={Clock3} tone="green" />
          <StatCard label="To do" value={summary.tasks?.byStatus?.todo ?? 0} note="Waiting to begin" icon={CheckSquare} tone="orange" />
          <StatCard label="Completed" value={summary.tasks?.byStatus?.completed ?? 0} note="Finished tasks" icon={CircleCheckBig} tone="purple" />
        </div>
      )}
      {!loading && !error && !projects.length && <div className="mb-5 rounded-xl border border-warning/20 bg-warning-soft px-4 py-3 text-sm text-warning">Create a project before adding tasks. <Link to="/projects" className="font-semibold underline">Go to projects</Link></div>}
      <section className="overflow-hidden rounded-xl border border-line bg-panel">
        <div className="grid gap-3 border-b border-line px-4 py-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 sm:px-5">
          <div className="relative"><Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input className="field pl-9" type="search" aria-label="Search tasks" placeholder="Search tasks..." value={filters.search} onChange={(event) => updateFilter("search", event.target.value)} /></div>
          <select className="field" aria-label="Filter by status" value={filters.status} onChange={(event) => updateFilter("status", event.target.value)}><option value="">All statuses</option>{TASK_STATUSES.map((status) => <option key={status} value={status}>{humanize(status)}</option>)}</select>
          <select className="field" aria-label="Filter by priority" value={filters.priority} onChange={(event) => updateFilter("priority", event.target.value)}><option value="">All priorities</option>{PRIORITIES.map((priority) => <option key={priority} value={priority}>{humanize(priority)}</option>)}</select>
          <select className="field" aria-label="Filter by project" value={filters.projectId} onChange={(event) => updateFilter("projectId", event.target.value)}><option value="">All projects</option>{projects.map((project) => <option key={project._id} value={project._id}>{project.name}</option>)}</select>
          <input className="field" aria-label="Filter by assignee" placeholder="Exact assignee" maxLength={120} value={filters.assignedMember} onChange={(event) => updateFilter("assignedMember", event.target.value)} />
          <input className="field" type="date" aria-label="Due on or after" title="Due on or after" value={filters.dueAfter} onChange={(event) => updateFilter("dueAfter", event.target.value)} />
          <input className="field" type="date" aria-label="Due on or before" title="Due on or before" value={filters.dueBefore} onChange={(event) => updateFilter("dueBefore", event.target.value)} />
        </div>
        {loading ? <LoadingState label="Loading tasks..." /> : error ? <div className="p-5"><ErrorState message={error} onRetry={() => loadTasks()} /></div> : tasks.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] border-collapse">
              <thead><tr className="table-head"><th className="px-5 py-3">Task</th><th className="px-5 py-3">Project</th><th className="px-5 py-3">Assignee</th><th className="px-5 py-3">Priority</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Due date</th><th className="px-5 py-3 text-right">Actions</th></tr></thead>
              <tbody>{tasks.map((task) => (
                <tr key={task._id} className="group hover:bg-slate-50/70">
                  <td className="table-cell"><div className="flex items-center gap-3"><span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-muted"><CheckSquare size={15} /></span><span className="min-w-0"><span className="block truncate font-medium text-ink">{task.title}</span><span className="block max-w-[230px] truncate text-xs text-muted">{task.description || "No description"}</span></span></div></td>
                  <td className="table-cell"><Link to={`/projects/${getId(task.projectId)}`} className="text-muted hover:text-accent">{projectNames.get(getId(task.projectId)) || "Project"}</Link></td>
                  <td className="table-cell text-muted">{task.assignedMember || "Unassigned"}</td>
                  <td className="table-cell"><PriorityBadge priority={task.priority} /></td>
                  <td className="table-cell"><StatusBadge status={task.status} /></td>
                  <td className="table-cell"><span className="inline-flex items-center gap-1.5 text-muted"><CalendarDays size={14} />{formatDate(task.dueDate)}</span></td>
                  <td className="table-cell text-right"><div className="inline-flex items-center"><IconButton icon={Pencil} label={`Edit ${task.title}`} onClick={() => { setEditing(task); setFormOpen(true); }} /><IconButton icon={Trash2} label={`Delete ${task.title}`} onClick={() => setDeleteTarget(task)} className="hover:text-danger" /></div></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : <EmptyState title={filters.search || filters.status || filters.priority || filters.projectId || filters.assignedMember || filters.dueAfter || filters.dueBefore ? "No matching tasks" : "No tasks yet"} description={filters.search || filters.status || filters.priority || filters.projectId || filters.assignedMember || filters.dueAfter || filters.dueBefore ? "Adjust your filters and try again." : "Create a task to track work on one of your projects."} action={!filters.search && !filters.status && !filters.priority && !filters.projectId && !filters.assignedMember && !filters.dueAfter && !filters.dueBefore && projects.length > 0 && <Button icon={Plus} onClick={openCreate}>Create your first task</Button>} />}
        {!loading && !error && pagination.total > 0 && <Pagination page={pagination.page} pages={pagination.pages} total={pagination.total} onChange={(page) => { setPagination((current) => ({ ...current, page })); void loadTasks(page); }} />}
      </section>
      <Modal open={formOpen} onClose={() => { setFormOpen(false); setEditing(null); }} title={editing ? "Edit task" : "New task"} description={editing ? "Assignment, status, and task details can be changed here." : "Add a task to one of your projects."}>
        {formOpen && <TaskForm key={editing?._id || "new"} initial={editing} projects={projects} onSave={saveTask} onCancel={() => { setFormOpen(false); setEditing(null); }} />}
      </Modal>
      <ConfirmDialog open={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)} onConfirm={() => void removeTask()} title="Delete task?" description={`Delete "${deleteTarget?.title || "this task"}"? This action cannot be undone.`} confirmLabel="Delete task" destructive busy={deleting} />
    </>
  );
}
