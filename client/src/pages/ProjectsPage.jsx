import { useEffect, useState } from "react";
import { Activity, BriefcaseBusiness, CalendarDays, CircleCheckBig, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { listClients } from "../api/clients.js";
import { getDashboardSummary } from "../api/dashboard.js";
import { createProject, deleteProject, listProjects, updateProject } from "../api/projects.js";
import { getApiError } from "../api/http.js";
import { ProjectForm } from "../components/EntityForms.jsx";
import { Button, ConfirmDialog, EmptyState, ErrorState, IconButton, LoadingState, Modal, PageHeader, Pagination, PriorityBadge, StatCard, StatusBadge } from "../components/ui.jsx";
import { useToast } from "../context/ToastContext.jsx";
import { PRIORITIES, PROJECT_STATUSES, formatDate, humanize } from "../lib/constants.js";
import { getId } from "../lib/presentation.js";

const PAGE_SIZE = 12;

export default function ProjectsPage() {
  const { notify } = useToast();
  const [searchParams] = useSearchParams();
  const [projects, setProjects] = useState([]);
  const [clients, setClients] = useState([]);
  const [summary, setSummary] = useState(null);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [filters, setFilters] = useState({
    search: "",
    status: "",
    priority: "",
    clientId: searchParams.get("clientId") || "",
    dueAfter: "",
    dueBefore: "",
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [cascadeTarget, setCascadeTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = async (page = pagination.page, nextFilters = filters) => {
    setLoading(true);
    setError("");
    try {
      const params = {
        page,
        limit: PAGE_SIZE,
        ...(nextFilters.search ? { search: nextFilters.search } : {}),
        ...(nextFilters.status ? { status: nextFilters.status } : {}),
        ...(nextFilters.priority ? { priority: nextFilters.priority } : {}),
        ...(nextFilters.clientId ? { clientId: nextFilters.clientId } : {}),
        ...(nextFilters.dueAfter ? { dueAfter: nextFilters.dueAfter } : {}),
        ...(nextFilters.dueBefore ? { dueBefore: nextFilters.dueBefore } : {}),
      };
      const [projectResult, clientResult] = await Promise.all([
        listProjects(params),
        listClients({ page: 1, limit: 100 }),
      ]);
      setProjects(projectResult.projects);
      setPagination(projectResult.pagination);
      setClients(clientResult.clients);
    } catch (requestError) {
      setError(getApiError(requestError, "Could not load projects."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setPagination((current) => ({ ...current, page: 1 }));
      void load(1, filters);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [filters.search, filters.status, filters.priority, filters.clientId, filters.dueAfter, filters.dueBefore]);

  useEffect(() => {
    let active = true;
    getDashboardSummary()
      .then(({ summary: result }) => { if (active) setSummary(result); })
      .catch((requestError) => { if (active) notify(getApiError(requestError, "Could not load project metrics."), "error"); });
    return () => { active = false; };
  }, [notify]);

  const updateFilter = (key, value) => setFilters((current) => ({ ...current, [key]: value }));
  const openCreate = () => { setEditing(null); setFormOpen(true); };
  const saveProject = async (input) => {
    if (editing) await updateProject(editing._id, input);
    else await createProject(input);
    setFormOpen(false);
    setEditing(null);
    notify(editing ? "Project updated." : "Project created.");
    await load(1);
  };

  const removeProject = async (force = false) => {
    const target = force ? cascadeTarget : deleteTarget;
    if (!target) return;
    setDeleting(true);
    try {
      const result = await deleteProject(target._id, force);
      setDeleteTarget(null);
      setCascadeTarget(null);
      notify(force && result.cascaded ? `Project and ${result.cascaded.tasks} task(s) deleted.` : "Project deleted.");
      await load();
    } catch (requestError) {
      if (!force && requestError.response?.status === 409) {
        setDeleteTarget(null);
        setCascadeTarget(target);
      } else {
        notify(getApiError(requestError, "Could not delete project."), "error");
      }
    } finally {
      setDeleting(false);
    }
  };

  const clientNames = new Map(clients.map((client) => [getId(client._id), client.companyName || client.name]));

  return (
    <>
      <PageHeader title="Projects" description="Plan and track the work you're delivering for each client." actions={<Button icon={Plus} onClick={openCreate} disabled={!clients.length && !loading}>New project</Button>} />
      {summary && (
        <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Total projects" value={summary.projects?.total ?? 0} note="Across your workspace" icon={BriefcaseBusiness} tone="blue" />
          <StatCard label="Active" value={summary.projects?.byStatus?.active ?? 0} note="Currently underway" icon={Activity} tone="green" />
          <StatCard label="Planning" value={summary.projects?.byStatus?.planning ?? 0} note="Preparing to start" icon={CalendarDays} tone="orange" />
          <StatCard label="Completed" value={summary.projects?.byStatus?.completed ?? 0} note="Delivered projects" icon={CircleCheckBig} tone="purple" />
        </div>
      )}
      {!loading && !error && !clients.length && (
        <div className="mb-5 rounded-xl border border-warning/20 bg-warning-soft px-4 py-3 text-sm text-warning">
          Add a client before creating a project. <Link to="/clients" className="font-semibold underline">Go to clients</Link>
        </div>
      )}
      <section className="overflow-hidden rounded-xl border border-line bg-panel">
        <div className="grid gap-3 border-b border-line px-4 py-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6 sm:px-5">
          <div className="relative">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input className="field pl-9" type="search" aria-label="Search projects" placeholder="Search projects..." value={filters.search} onChange={(event) => updateFilter("search", event.target.value)} />
          </div>
          <select className="field" aria-label="Filter by status" value={filters.status} onChange={(event) => updateFilter("status", event.target.value)}>
            <option value="">All statuses</option>{PROJECT_STATUSES.map((status) => <option key={status} value={status}>{humanize(status)}</option>)}
          </select>
          <select className="field" aria-label="Filter by priority" value={filters.priority} onChange={(event) => updateFilter("priority", event.target.value)}>
            <option value="">All priorities</option>{PRIORITIES.map((priority) => <option key={priority} value={priority}>{humanize(priority)}</option>)}
          </select>
          <select className="field" aria-label="Filter by client" value={filters.clientId} onChange={(event) => updateFilter("clientId", event.target.value)}>
            <option value="">All clients</option>{clients.map((client) => <option key={client._id} value={client._id}>{client.companyName || client.name}</option>)}
          </select>
          <input className="field" type="date" aria-label="Due on or after" title="Due on or after" value={filters.dueAfter} onChange={(event) => updateFilter("dueAfter", event.target.value)} />
          <input className="field" type="date" aria-label="Due on or before" title="Due on or before" value={filters.dueBefore} onChange={(event) => updateFilter("dueBefore", event.target.value)} />
        </div>
        {loading ? <LoadingState label="Loading projects..." /> : error ? <div className="p-5"><ErrorState message={error} onRetry={() => load()} /></div> : projects.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[790px] border-collapse">
              <thead><tr className="table-head"><th className="px-5 py-3">Project</th><th className="px-5 py-3">Client</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Priority</th><th className="px-5 py-3">Due date</th><th className="px-5 py-3 text-right">Actions</th></tr></thead>
              <tbody>
                {projects.map((project) => (
                  <tr key={project._id} className="group hover:bg-slate-50/70">
                    <td className="table-cell"><Link to={`/projects/${project._id}`} className="flex items-center gap-3"><span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent"><BriefcaseBusiness size={17} /></span><span className="min-w-0"><span className="block truncate font-medium text-ink group-hover:text-accent">{project.name}</span><span className="block max-w-[260px] truncate text-xs text-muted">{project.description || "No description"}</span></span></Link></td>
                    <td className="table-cell"><Link to={`/clients/${getId(project.clientId)}`} className="text-muted hover:text-accent">{clientNames.get(getId(project.clientId)) || "Client"}</Link></td>
                    <td className="table-cell"><StatusBadge status={project.status} /></td>
                    <td className="table-cell"><PriorityBadge priority={project.priority} /></td>
                    <td className="table-cell"><span className="inline-flex items-center gap-1.5 text-muted"><CalendarDays size={14} />{formatDate(project.dueDate)}</span></td>
                    <td className="table-cell text-right"><div className="inline-flex items-center"><IconButton icon={Pencil} label={`Edit ${project.name}`} onClick={() => { setEditing(project); setFormOpen(true); }} /><IconButton icon={Trash2} label={`Delete ${project.name}`} onClick={() => setDeleteTarget(project)} className="hover:text-danger" /></div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <EmptyState title={filters.search || filters.status || filters.priority || filters.clientId || filters.dueAfter || filters.dueBefore ? "No matching projects" : "No projects yet"} description={filters.search || filters.status || filters.priority || filters.clientId || filters.dueAfter || filters.dueBefore ? "Adjust your filters and try again." : "Create a project to plan work for one of your clients."} action={!filters.search && !filters.status && !filters.priority && !filters.clientId && !filters.dueAfter && !filters.dueBefore && clients.length > 0 && <Button icon={Plus} onClick={openCreate}>Create your first project</Button>} />}
        {!loading && !error && pagination.total > 0 && <Pagination page={pagination.page} pages={pagination.pages} total={pagination.total} onChange={(page) => { setPagination((current) => ({ ...current, page })); void load(page); }} />}
      </section>

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? "Edit project" : "New project"} description="Project dates and client ownership are validated by the service.">
        {formOpen && <ProjectForm key={editing?._id || "new"} initial={editing} clients={clients} onSave={saveProject} onCancel={() => setFormOpen(false)} />}
      </Modal>
      <ConfirmDialog open={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)} onConfirm={() => void removeProject(false)} title="Delete project?" description={`Delete ${deleteTarget?.name || "this project"}? If it has tasks, you'll be asked before any related records are removed.`} confirmLabel="Delete project" destructive busy={deleting} />
      <ConfirmDialog open={Boolean(cascadeTarget)} onClose={() => setCascadeTarget(null)} onConfirm={() => void removeProject(true)} title="Delete project and tasks?" description="This project has tasks. Continuing permanently deletes the project and all its tasks, and records the cascade in activity. This cannot be undone." confirmLabel="Delete everything" destructive busy={deleting} />
    </>
  );
}
