import { useEffect, useState } from "react";
import { ArrowRight, BriefcaseBusiness, CircleAlert, ListTodo, Plus, Users } from "lucide-react";
import { Link } from "react-router-dom";
import { getDashboardSummary } from "../api/dashboard.js";
import { listProjects } from "../api/projects.js";
import { listTasks } from "../api/tasks.js";
import { getApiError } from "../api/http.js";
import ActivityTimeline from "../components/ActivityTimeline.jsx";
import { Button, ErrorState, LoadingState, PageHeader, PriorityBadge, StatCard, StatusBadge } from "../components/ui.jsx";
import { formatDate, humanize } from "../lib/constants.js";
import { getId } from "../lib/presentation.js";

function StatusSummary({ title, counts, total, kind }) {
  const rows = Object.entries(counts || {});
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
                <div className={`h-full rounded-full ${kind === "tasks" ? "bg-positive" : "bg-accent"}`} style={{ width: `${percentage}%` }} />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export default function DashboardPage() {
  const [data, setData] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const [summaryResult, taskResult, projectResult] = await Promise.all([
        getDashboardSummary(),
        listTasks({ page: 1, limit: 6 }),
        listProjects({ page: 1, limit: 100 }),
      ]);
      setData(summaryResult.summary);
      setTasks(taskResult.tasks);
      setProjects(projectResult.projects);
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

  return (
    <>
      <PageHeader
        title="Overview"
        description="A snapshot of your agency's clients, projects, and work in progress."
        actions={<>
          <Link to="/clients"><Button variant="secondary" icon={Users}>Add client</Button></Link>
          <Link to="/projects"><Button icon={Plus}>New project</Button></Link>
        </>}
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total clients" value={data?.clients?.total ?? 0} note="Across your workspace" icon={Users} />
        <StatCard label="Projects" value={data?.projects?.total ?? 0} note={`${data?.projects?.byStatus?.active ?? 0} active`} icon={BriefcaseBusiness} />
        <StatCard label="Tasks" value={data?.tasks?.total ?? 0} note={`${data?.tasks?.byStatus?.completed ?? 0} completed`} icon={ListTodo} />
        <StatCard label="Overdue tasks" value={data?.tasks?.overdue ?? 0} note="Not yet completed" icon={CircleAlert} />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-2">
        <StatusSummary title="Projects by status" counts={data?.projects?.byStatus} total={data?.projects?.total} kind="projects" />
        <StatusSummary title="Tasks by status" counts={data?.tasks?.byStatus} total={data?.tasks?.total} kind="tasks" />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.3fr_0.7fr]">
        <section className="overflow-hidden rounded-xl border border-line bg-panel">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <div>
              <h2 className="text-sm font-semibold text-ink">Recent tasks</h2>
              <p className="mt-1 text-xs text-muted">Latest work across all projects</p>
            </div>
            <Link to="/tasks" className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline">All tasks <ArrowRight size={14} /></Link>
          </div>
          {tasks.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse">
                <thead><tr className="table-head"><th className="px-5 py-3">Task</th><th className="px-5 py-3">Project</th><th className="px-5 py-3">Priority</th><th className="px-5 py-3">Status</th></tr></thead>
                <tbody>
                  {tasks.map((task) => (
                    <tr key={task._id} className="hover:bg-slate-50/70">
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
    </>
  );
}
