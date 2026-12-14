import { useEffect, useState } from "react";
import { ArrowRight, BriefcaseBusiness, CircleAlert, CircleCheckBig, CircleDashed, Clock3, ListTodo, Plus, Users } from "lucide-react";
import { Link } from "react-router-dom";
import { getDashboardSummary } from "../api/dashboard.js";
import { listClients } from "../api/clients.js";
import { listProjects } from "../api/projects.js";
import { listTasks } from "../api/tasks.js";
import { getApiError } from "../api/http.js";
import ActivityTimeline from "../components/ActivityTimeline.jsx";
import { Button, ErrorState, LoadingState, PageHeader, PriorityBadge, StatCard, StatusBadge } from "../components/ui.jsx";
import { formatDate } from "../lib/constants.js";
import { getId } from "../lib/presentation.js";
import { useAuth } from "../context/AuthContext.jsx";

const projectStatuses = [
  { key: "planning", label: "Planning", color: "#2685ff" },
  { key: "active", label: "Active", color: "#20c982" },
  { key: "on_hold", label: "On Hold", color: "#ffad4d" },
  { key: "completed", label: "Completed", color: "#9b6bff" },
  { key: "cancelled", label: "Cancelled", color: "#f05263" },
];

function ProjectStatusChart({ counts = {}, total = 0 }) {
  const projectTotal = Number(total) || 0;
  const circumference = 2 * Math.PI * 62;
  let offset = 0;
  const segments = projectStatuses.map((status) => {
    const count = Number(counts[status.key]) || 0;
    const length = projectTotal ? (count / projectTotal) * circumference : 0;
    const segment = { ...status, count, length, offset };
    offset += length;
    return segment;
  });

  return (
    <section className="rounded-xl border border-line bg-panel p-5 shadow-[0_12px_28px_rgba(0,0,0,0.12)] sm:p-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold text-ink">Project overview</h2>
          <p className="mt-1 text-xs text-muted">Project status distribution</p>
        </div>
        <span className="rounded-full border border-line bg-panel-raised px-2.5 py-1 text-xs text-muted">{projectTotal} total</span>
      </div>
      <div className="mt-5 grid items-center gap-5 sm:grid-cols-[minmax(160px,0.9fr)_1.1fr]">
        <div className="mx-auto w-full max-w-[190px]">
          <svg viewBox="0 0 180 180" role="img" aria-label={`Project status distribution, ${projectTotal} total projects`} className="w-full overflow-visible">
            <circle cx="90" cy="90" r="62" fill="none" stroke="var(--color-divider)" strokeWidth="19" />
            {projectTotal > 0 && segments.map((segment) => (
              <circle
                key={segment.key}
                cx="90"
                cy="90"
                r="62"
                fill="none"
                stroke={segment.color}
                strokeWidth="19"
                strokeDasharray={`${segment.length} ${circumference - segment.length}`}
                strokeDashoffset={-segment.offset}
                transform="rotate(-90 90 90)"
              />
            ))}
            <text x="90" y="85" textAnchor="middle" className="fill-muted text-[11px]">Projects</text>
            <text x="90" y="111" textAnchor="middle" className="fill-ink text-[24px] font-semibold">{projectTotal}</text>
          </svg>
        </div>
        <ul className="space-y-3">
          {segments.map((segment) => {
            const percentage = projectTotal ? Math.round((segment.count / projectTotal) * 100) : 0;
            return (
              <li key={segment.key} className="flex items-center justify-between gap-3 text-sm">
                <span className="flex min-w-0 items-center gap-2.5 text-muted">
                  <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: segment.color }} />
                  {segment.label}
                </span>
                <span className="shrink-0 tabular-nums text-ink"><span className="font-medium">{segment.count}</span><span className="ml-2 text-xs text-muted">{percentage}%</span></span>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

function TaskProgressCard({ tasks = {} }) {
  const total = Number(tasks.total) || 0;
  const counts = tasks.byStatus || {};
  const completed = Number(counts.completed) || 0;
  const inProgress = (Number(counts.in_progress) || 0) + (Number(counts.review) || 0);
  const toDo = Number(counts.todo) || 0;
  const completion = total ? Math.round((completed / total) * 100) : 0;
  const statuses = [
    { label: "Completed", value: completed, icon: CircleCheckBig, color: "text-positive", dot: "bg-positive" },
    { label: "In progress", value: inProgress, icon: Clock3, color: "text-blue", dot: "bg-blue" },
    { label: "To do", value: toDo, icon: CircleDashed, color: "text-warning", dot: "bg-warning" },
  ];

  return (
    <section className="rounded-xl border border-line bg-panel p-5 shadow-[0_12px_28px_rgba(0,0,0,0.12)] sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div><h2 className="text-sm font-semibold text-ink">Task progress</h2><p className="mt-1 text-xs text-muted">Completion across all workspace tasks</p></div>
        <span className="flex size-10 items-center justify-center rounded-xl border border-accent/15 bg-accent/10 text-accent"><ListTodo size={19} /></span>
      </div>
      <div className="mt-6 flex items-end gap-2">
        <span className="text-4xl font-semibold tracking-tight text-ink">{completion}%</span>
        <span className="pb-1 text-sm text-muted">complete</span>
      </div>
      <p className="mt-1 text-xs text-muted">{completed} of {total} tasks completed</p>
      <div
        className="mt-4 h-2.5 overflow-hidden rounded-full bg-slate-100"
        role="progressbar"
        aria-label="Task completion"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={completion}
        aria-valuetext={`${completion}% complete`}
      >
        <div className="h-full rounded-full bg-gradient-to-r from-accent to-accent-hover transition-[width]" style={{ width: `${completion}%` }} />
      </div>
      <div className="mt-5 grid grid-cols-3 gap-2 sm:gap-3">
        {statuses.map(({ label, value, icon: Icon, color, dot }) => (
          <div key={label} className="rounded-lg border border-line bg-panel-raised p-3">
            <p className={`flex items-center gap-1.5 text-[11px] sm:text-xs ${color}`}><Icon size={13} /><span className="truncate">{label}</span></p>
            <p className="mt-2 flex items-center gap-1.5 text-lg font-semibold text-ink"><span className={`size-1.5 rounded-full ${dot}`} />{value}</p>
          </div>
        ))}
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
        <StatCard label="Total clients" value={data?.clients?.total ?? 0} note="Across your workspace" icon={Users} tone="blue" />
        <StatCard label="Projects" value={data?.projects?.total ?? 0} note={`${data?.projects?.byStatus?.active ?? 0} active`} icon={BriefcaseBusiness} tone="green" />
        <StatCard label="Tasks" value={data?.tasks?.total ?? 0} note={`${data?.tasks?.byStatus?.completed ?? 0} completed`} icon={ListTodo} tone="orange" />
        <StatCard label="Overdue tasks" value={data?.tasks?.overdue ?? 0} note="Not yet completed" icon={CircleAlert} tone="purple" />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.1fr_0.9fr]">
        <ProjectStatusChart counts={data?.projects?.byStatus} total={data?.projects?.total} />
        <TaskProgressCard tasks={data?.tasks} />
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
