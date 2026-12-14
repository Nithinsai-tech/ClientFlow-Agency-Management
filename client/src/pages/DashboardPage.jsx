import { useEffect, useState } from "react";
import { ArrowRight, BriefcaseBusiness, CircleAlert, CircleCheckBig, ListTodo, Plus, Users } from "lucide-react";
import { Link } from "react-router-dom";
import { getDashboardSummary } from "../api/dashboard.js";
import { listClients } from "../api/clients.js";
import { listProjects } from "../api/projects.js";
import { listTasks } from "../api/tasks.js";
import { getApiError } from "../api/http.js";
import ActivityTimeline from "../components/ActivityTimeline.jsx";
import { Button, ErrorState, LoadingState, PageHeader, PriorityBadge, StatCard, StatusBadge } from "../components/ui.jsx";
import { formatDate, humanize } from "../lib/constants.js";
import { getId } from "../lib/presentation.js";
import { useAuth } from "../context/AuthContext.jsx";

function StatusSummary({ title, counts, total }) {
  const rows = Object.entries(counts || {});
  const statusColor = {
    planning: "bg-blue",
    active: "bg-positive",
    completed: "bg-purple",
    on_hold: "bg-warning",
    cancelled: "bg-danger",
  };
  return (
    <section className="rounded-xl border border-line bg-panel p-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold text-ink">{title}</h2>
          <p className="mt-1 text-xs text-muted">{total} total</p>
        </div>
        <span className="text-xs text-muted">{rows.length} statuses</span>
      </div>
      <div className="mt-5 space-y-4">
        {rows.map(([status, count]) => {
          const percentage = total ? Math.round((count / total) * 100) : 0;
          return (
            <div key={status}>
              <div className="mb-1.5 flex items-center justify-between gap-3 text-xs">
                <span className="text-muted">{humanize(status)}</span>
                <span className="font-medium text-ink">{count}</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                <div className={`h-full rounded-full ${statusColor[status] || "bg-accent"}`} style={{ width: `${percentage}%` }} />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [clients, setClients] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const [summaryResult, taskResult, projectResult, clientResult] = await Promise.all([
        getDashboardSummary(),
        listTasks({ page: 1, limit: 6 }),
        listProjects({ page: 1, limit: 100 }),
        listClients({ page: 1, limit: 100 }),
      ]);
      setData(summaryResult.summary);
      setTasks(taskResult.tasks);
      setProjects(projectResult.projects);
      setClients(clientResult.clients);
    } catch (requestError) {
      setError(getApiError(requestError, "Could not load the dashboard."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  if (loading) return <LoadingState label="Loading your workspace..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const projectNames = new Map(projects.map((project) => [getId(project._id), project.name]));
  const clientNames = new Map(clients.map((client) => [getId(client._id), client.companyName || client.name]));

  return (
    <>
      <PageHeader
        title={`Welcome back${user?.name ? `, ${user.name.split(" ")[0]}` : ""}`}
        description={user?.agencyName ? `${user.agencyName} · Your workspace at a glance.` : "Your agency's clients, projects, and work in progress at a glance."}
        actions={<>
          <Link to="/clients"><Button variant="secondary" icon={Users}>Add client</Button></Link>
          <Link to="/projects"><Button icon={Plus}>New project</Button></Link>
        </>}
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total clients" value={data?.clients?.total ?? 0} note="Across your workspace" icon={Users} tone="orange" />
        <StatCard label="Projects" value={data?.projects?.total ?? 0} note={`${data?.projects?.byStatus?.active ?? 0} active`} icon={BriefcaseBusiness} tone="blue" />
        <StatCard label="Tasks" value={data?.tasks?.total ?? 0} note={`${data?.tasks?.byStatus?.completed ?? 0} completed`} icon={ListTodo} tone="purple" />
        <StatCard label="Overdue tasks" value={data?.tasks?.overdue ?? 0} note="Not yet completed" icon={CircleAlert} tone="red" />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.1fr_0.9fr]">
        <StatusSummary title="Project overview" counts={data?.projects?.byStatus} total={data?.projects?.total} />
        <section className="rounded-xl border border-line bg-panel p-5 shadow-[0_12px_28px_rgba(0,0,0,0.12)]">
          {(() => {
            const counts = data?.tasks?.byStatus || {};
            const total = data?.tasks?.total || 0;
            const completed = counts.completed || 0;
            const pending = counts.todo || 0;
            const active = (counts.in_progress || 0) + (counts.review || 0);
            const completion = total ? Math.round((completed / total) * 100) : 0;
            return (
              <>
                <div className="flex items-start justify-between gap-4">
                  <div><h2 className="text-sm font-semibold text-ink">Task progress</h2><p className="mt-1 text-xs text-muted">Completion across all workspace tasks</p></div>
                  <span className="flex size-10 items-center justify-center rounded-xl bg-positive-soft text-positive"><CircleCheckBig size={19} /></span>
                </div>
                <div className="mt-6 flex items-end gap-2"><span className="text-4xl font-semibold tracking-tight text-ink">{completion}%</span><span className="pb-1 text-sm text-muted">complete</span></div>
                <div className="mt-4 flex h-2 overflow-hidden rounded-full bg-slate-100" role="img" aria-label={`${completion}% of tasks completed`}>
                  <span className="bg-positive transition-all" style={{ width: `${completion}%` }} />
                  <span className="bg-blue transition-all" style={{ width: `${total ? Math.round((active / total) * 100) : 0}%` }} />
                  <span className="bg-accent transition-all" style={{ width: `${total ? Math.round((pending / total) * 100) : 0}%` }} />
                </div>
                <div className="mt-5 grid grid-cols-3 gap-3">
                  {[["Completed", completed, "bg-positive"], ["In progress", active, "bg-blue"], ["To do", pending, "bg-accent"]].map(([label, count, color]) => (
                    <div key={label} className="rounded-lg border border-line bg-panel-raised p-3">
                      <p className="flex items-center gap-1.5 text-xs text-muted"><span className={`size-1.5 rounded-full ${color}`} />{label}</p>
                      <p className="mt-2 text-lg font-semibold text-ink">{count}</p>
                    </div>
                  ))}
                </div>
              </>
            );
          })()}
        </section>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.15fr_0.85fr]">
        <section className="overflow-hidden rounded-xl border border-line bg-panel">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <div>
              <h2 className="text-sm font-semibold text-ink">Recent projects</h2>
              <p className="mt-1 text-xs text-muted">Latest projects across your clients</p>
            </div>
            <Link to="/projects" className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline">All projects <ArrowRight size={14} /></Link>
          </div>
          {projects.length ? (
            <div className="divide-y divide-line">
              {projects.slice(0, 5).map((project) => (
                <Link key={project._id} to={`/projects/${project._id}`} className="flex items-center justify-between gap-4 px-5 py-4 transition hover:bg-slate-50/70">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-blue/10 text-blue"><BriefcaseBusiness size={17} /></span>
                    <span className="min-w-0"><span className="block truncate text-sm font-medium text-ink">{project.name}</span><span className="mt-1 block truncate text-xs text-muted">{clientNames.get(getId(project.clientId)) || "Client"}{project.dueDate ? ` · Due ${formatDate(project.dueDate)}` : ""}</span></span>
                  </div>
                  <StatusBadge status={project.status} />
                </Link>
              ))}
            </div>
          ) : <p className="px-5 py-9 text-center text-sm text-muted">No projects yet. Create a client project to see it here.</p>}
        </section>

        <section className="overflow-hidden rounded-xl border border-line bg-panel">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <div>
              <h2 className="text-sm font-semibold text-ink">Recent activity</h2>
              <p className="mt-1 text-xs text-muted">The latest changes in your workspace</p>
            </div>
            <Link to="/activity" className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline">View all <ArrowRight size={14} /></Link>
          </div>
          <ActivityTimeline activities={data?.recentActivity || []} compact />
        </section>
      </div>

      <section className="mt-5 overflow-hidden rounded-xl border border-line bg-panel">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <div><h2 className="text-sm font-semibold text-ink">Recent tasks</h2><p className="mt-1 text-xs text-muted">Latest work across all projects</p></div>
          <Link to="/tasks" className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline">All tasks <ArrowRight size={14} /></Link>
        </div>
        {tasks.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse">
              <thead><tr className="table-head"><th className="px-5 py-3">Task</th><th className="px-5 py-3">Project</th><th className="px-5 py-3">Priority</th><th className="px-5 py-3">Status</th></tr></thead>
              <tbody>
                {tasks.map((task) => (
                  <tr key={task._id} className="transition hover:bg-slate-50/70">
                    <td className="table-cell"><Link to={`/tasks?taskId=${task._id}`} className="font-medium text-ink hover:text-accent">{task.title}</Link><p className="mt-1 text-xs text-muted">{task.assignedMember || "Unassigned"}{task.dueDate ? ` · Due ${formatDate(task.dueDate)}` : ""}</p></td>
                    <td className="table-cell"><Link to={`/projects/${getId(task.projectId)}`} className="text-muted hover:text-accent">{projectNames.get(getId(task.projectId)) || "Project"}</Link></td>
                    <td className="table-cell"><PriorityBadge priority={task.priority} /></td>
                    <td className="table-cell"><StatusBadge status={task.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="px-5 py-9 text-center text-sm text-muted">No tasks yet. Create a project and add your first task.</p>}
      </section>
    </>
  );
}
