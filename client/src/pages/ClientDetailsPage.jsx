import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, BriefcaseBusiness, CalendarDays, Globe2, Mail, Pencil, Phone } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { getClient, updateClient } from "../api/clients.js";
import { listProjects } from "../api/projects.js";
import { getApiError } from "../api/http.js";
import { ClientForm } from "../components/EntityForms.jsx";
import { Button, EmptyState, ErrorState, LoadingState, Modal, PageHeader, Pagination, StatusBadge } from "../components/ui.jsx";
import { useToast } from "../context/ToastContext.jsx";
import { formatDate } from "../lib/constants.js";

const PAGE_SIZE = 8;

export default function ClientDetailsPage() {
  const { clientId } = useParams();
  const { notify } = useToast();
  const [client, setClient] = useState(null);
  const [projects, setProjects] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [formOpen, setFormOpen] = useState(false);

  const load = useCallback(async (page = 1) => {
    setLoading(true);
    setError("");
    try {
      const [clientResult, projectResult] = await Promise.all([
        getClient(clientId),
        listProjects({ clientId, page, limit: PAGE_SIZE }),
      ]);
      setClient(clientResult.client);
      setProjects(projectResult.projects);
      setPagination(projectResult.pagination);
    } catch (requestError) {
      setError(getApiError(requestError, "Could not load this client."));
    } finally {
      setLoading(false);
    }
  }, [clientId]);

  useEffect(() => { void load(); }, [load]);

  const save = async (input) => {
    const result = await updateClient(clientId, input);
    setClient(result.client);
    setFormOpen(false);
    notify("Client updated.");
  };

  if (loading) return <LoadingState label="Loading client..." />;
  if (error) return <ErrorState message={error} onRetry={() => load()} />;
  if (!client) return <ErrorState message="Client not found." />;

  return (
    <>
      <Link to="/clients" className="mb-5 inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-accent"><ArrowLeft size={16} /> All clients</Link>
      <PageHeader
        title={client.companyName || client.name}
        description={client.companyName ? client.name : "Client profile and related work"}
        actions={<Button variant="secondary" icon={Pencil} onClick={() => setFormOpen(true)}>Edit client</Button>}
      />
      <div className="grid gap-5 xl:grid-cols-[0.8fr_1.2fr]">
        <section className="rounded-xl border border-line bg-panel p-5">
          <div className="flex items-center gap-3 border-b border-line pb-4">
            <span className="flex size-11 items-center justify-center rounded-xl bg-accent-soft text-accent"><BriefcaseBusiness size={20} /></span>
            <div className="min-w-0">
              <h2 className="truncate text-base font-semibold text-ink">{client.name}</h2>
              <p className="truncate text-sm text-muted">{client.companyName || "No company name"}</p>
            </div>
          </div>
          <dl className="space-y-4 py-4">
            <div className="flex gap-3"><Mail size={16} className="mt-0.5 shrink-0 text-muted" /><div><dt className="text-xs text-muted">Email</dt><dd className="mt-0.5 text-sm text-ink">{client.email ? <a href={`mailto:${client.email}`} className="hover:text-accent">{client.email}</a> : "—"}</dd></div></div>
            <div className="flex gap-3"><Phone size={16} className="mt-0.5 shrink-0 text-muted" /><div><dt className="text-xs text-muted">Phone</dt><dd className="mt-0.5 text-sm text-ink">{client.phone || "—"}</dd></div></div>
            <div className="flex gap-3"><Globe2 size={16} className="mt-0.5 shrink-0 text-muted" /><div><dt className="text-xs text-muted">Website</dt><dd className="mt-0.5 break-all text-sm text-ink">{client.website ? <a href={client.website} target="_blank" rel="noreferrer" className="hover:text-accent">{client.website}</a> : "—"}</dd></div></div>
            <div className="flex gap-3"><CalendarDays size={16} className="mt-0.5 shrink-0 text-muted" /><div><dt className="text-xs text-muted">Added</dt><dd className="mt-0.5 text-sm text-ink">{formatDate(client.createdAt)}</dd></div></div>
          </dl>
          {client.notes && <div className="border-t border-line pt-4"><h3 className="text-xs font-semibold uppercase tracking-wide text-muted">Notes</h3><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-ink">{client.notes}</p></div>}
        </section>

        <section className="overflow-hidden rounded-xl border border-line bg-panel">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <div><h2 className="text-sm font-semibold text-ink">Projects</h2><p className="mt-1 text-xs text-muted">{pagination.total} related projects</p></div>
            <Link to={`/projects?clientId=${clientId}`} className="text-xs font-medium text-accent hover:underline">View projects</Link>
          </div>
          {projects.length ? (
            <div className="divide-y divide-line">
              {projects.map((project) => (
                <Link key={project._id} to={`/projects/${project._id}`} className="flex items-center justify-between gap-4 px-5 py-4 hover:bg-slate-50/70">
                  <div className="min-w-0"><p className="truncate text-sm font-medium text-ink">{project.name}</p><p className="mt-1 text-xs text-muted">{project.dueDate ? `Due ${formatDate(project.dueDate)}` : "No due date"}</p></div>
                  <StatusBadge status={project.status} />
                </Link>
              ))}
            </div>
          ) : <EmptyState title="No projects yet" description="Projects associated with this client will appear here." />}
          {pagination.total > PAGE_SIZE && <Pagination page={pagination.page} pages={pagination.pages} total={pagination.total} onChange={(page) => { setPagination((current) => ({ ...current, page })); void load(page); }} />}
        </section>
      </div>
      <Modal open={formOpen} onClose={() => setFormOpen(false)} title="Edit client" description="Update this client's details.">
        {formOpen && <ClientForm key={client._id} initial={client} onSave={save} onCancel={() => setFormOpen(false)} />}
      </Modal>
    </>
  );
}
