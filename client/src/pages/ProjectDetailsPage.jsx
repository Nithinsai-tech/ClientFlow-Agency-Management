import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, CalendarDays, Pencil, Trash2 } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { getClient, listClients } from "../api/clients.js";
import { getProject, updateProject, deleteProject } from "../api/projects.js";
import { listTasks } from "../api/tasks.js";
import { getApiError } from "../api/http.js";
import { ProjectForm } from "../components/EntityForms.jsx";
import { Button, ConfirmDialog, EmptyState, ErrorState, IconButton, LoadingState, Modal, PageHeader, Pagination, PriorityBadge, StatusBadge } from "../components/ui.jsx";
import { useToast } from "../context/ToastContext.jsx";
import { formatDate } from "../lib/constants.js";
import { getId } from "../lib/presentation.js";

const PAGE_SIZE = 8;

export default function ProjectDetailsPage() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const { notify } = useToast();
  const [project, setProject] = useState(null);
  const [clientName, setClientName] = useState("");
  const [clients, setClients] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(false);
  const [cascadeOpen, setCascadeOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async (page = 1) => {
    setLoading(true);
    setError("");
    try {
      const [projectResult, taskResult, clientResult] = await Promise.all([
        getProject(projectId),
        listTasks({ projectId, page, limit: PAGE_SIZE }),
        listClients({ page: 1, limit: 100 }),
      ]);
      const currentProject = projectResult.project;
      setProject(currentProject);
      setTasks(taskResult.tasks);
      setPagination(taskResult.pagination);
      const currentClient = clientResult.clients.find((item) => getId(item._id) === getId(currentProject.clientId))
        || (await getClient(getId(currentProject.clientId))).client;
      setClients(clientResult.clients.some((item) => getId(item._id) === getId(currentProject.clientId))
        ? clientResult.clients
        : [...clientResult.clients, currentClient]);
      setClientName(currentClient.companyName || currentClient.name);
    } catch (requestError) {
      setError(getApiError(requestError, "Could not load this project."));
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => { void load(); }, [load]);

  const save = async (input) => {
    const result = await updateProject(projectId, input);
    setProject(result.project);
    setFormOpen(false);
    notify("Project updated.");
    await load(pagination.page);
  };

  const remove = async (force = false) => {
    setDeleting(true);
    try {
      await deleteProject(projectId, force);
      notify(force ? "Project and related tasks deleted." : "Project deleted.");
      navigate("/projects", { replace: true });
    } catch (requestError) {
      if (!force && requestError.response?.status === 409) {
        setDeleteTarget(false);
        setCascadeOpen(true);
      } else {
        notify(getApiError(requestError, "Could not delete project."), "error");
      }
    } finally {
      setDeleting(false);
    }
  };

  if (loading) return <LoadingState label="Loading project..." />;
  if (error) return <ErrorState message={error} onRetry={() => load()} />;
  if (!project) return <ErrorState message="Project not found." />;

  return (
    <>
      <Link to="/projects" className="mb-5 inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-accent"><ArrowLeft size={16} /> All projects</Link>
      <PageHeader
        title={project.name}
        description={project.description || `Project for ${clientName}`}
        actions={<>
          <Button variant="secondary" icon={Pencil} onClick={() => setFormOpen(true)}>Edit project</Button>
          <IconButton icon={Trash2} label="Delete project" onClick={() => setDeleteTarget(true)} className="border border-line hover:text-danger" />
        </>}
      />
      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-line bg-panel p-4"><p className="text-xs font-medium text-muted">Client</p><Link to={`/clients/${getId(project.clientId)}`} className="mt-2 block truncate text-sm font-medium text-ink hover:text-accent">{clientName}</Link></div>
        <div className="rounded-xl border border-line bg-panel p-4"><p className="text-xs font-medium text-muted">Status</p><div className="mt-2"><StatusBadge status={project.status} /></div></div>
        <div className="rounded-xl border border-line bg-panel p-4"><p className="text-xs font-medium text-muted">Priority</p><div className="mt-2"><PriorityBadge priority={project.priority} /></div></div>
        <div className="rounded-xl border border-line bg-panel p-4"><p className="text-xs font-medium text-muted">Timeline</p><p className="mt-2 inline-flex items-center gap-1.5 text-sm text-ink"><CalendarDays size={15} className="text-muted" />{formatDate(project.startDate)} – {formatDate(project.dueDate)}</p></div>
      </div>
      {project.budget !== undefined && project.budget !== null && <div className="mb-5 rounded-xl border border-line bg-panel p-4"><p className="text-xs font-medium text-muted">Budget</p><p className="mt-1 text-lg font-semibold text-ink">{new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(project.budget)}</p></div>}
      <section className="overflow-hidden rounded-xl border border-line bg-panel">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <div><h2 className="text-sm font-semibold text-ink">Tasks</h2><p className="mt-1 text-xs text-muted">{pagination.total} related tasks</p></div>
          <Link to={`/tasks?projectId=${projectId}`} className="text-xs font-medium text-accent hover:underline">View tasks</Link>
        </div>
        {tasks.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse">
              <thead><tr className="table-head"><th className="px-5 py-3">Task</th><th className="px-5 py-3">Assignee</th><th className="px-5 py-3">Priority</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Due</th></tr></thead>
              <tbody>{tasks.map((task) => <tr key={task._id}><td className="table-cell font-medium text-ink">{task.title}</td><td className="table-cell text-muted">{task.assignedMember || "Unassigned"}</td><td className="table-cell"><PriorityBadge priority={task.priority} /></td><td className="table-cell"><StatusBadge status={task.status} /></td><td className="table-cell text-muted">{formatDate(task.dueDate)}</td></tr>)}</tbody>
            </table>
          </div>
        ) : <EmptyState title="No tasks yet" description="Tasks created for this project will appear here." />}
        {pagination.total > PAGE_SIZE && <Pagination page={pagination.page} pages={pagination.pages} total={pagination.total} onChange={(page) => { setPagination((current) => ({ ...current, page })); void load(page); }} />}
      </section>
      <Modal open={formOpen} onClose={() => setFormOpen(false)} title="Edit project" description="Update project details and ownership.">
        {formOpen && <ProjectForm key={project._id} initial={project} clients={clients} onSave={save} onCancel={() => setFormOpen(false)} />}
      </Modal>
      <ConfirmDialog open={deleteTarget} onClose={() => setDeleteTarget(false)} onConfirm={() => void remove(false)} title="Delete project?" description="Delete this project? If it has tasks, you'll be asked before any related records are removed." confirmLabel="Delete project" destructive busy={deleting} />
      <ConfirmDialog open={cascadeOpen} onClose={() => setCascadeOpen(false)} onConfirm={() => void remove(true)} title="Delete project and tasks?" description="This project has tasks. Continuing permanently deletes the project and all its tasks, and records the cascade in activity. This cannot be undone." confirmLabel="Delete everything" destructive busy={deleting} />
    </>
  );
}
