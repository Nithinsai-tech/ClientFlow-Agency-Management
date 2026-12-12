import { useEffect, useState } from "react";
import { Building2, ExternalLink, Mail, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";
import { createClient, deleteClient, listClients, updateClient } from "../api/clients.js";
import { getApiError } from "../api/http.js";
import { ClientForm } from "../components/EntityForms.jsx";
import { Button, ConfirmDialog, EmptyState, ErrorState, IconButton, LoadingState, Modal, PageHeader, Pagination } from "../components/ui.jsx";
import { useToast } from "../context/ToastContext.jsx";

const PAGE_SIZE = 12;

export default function ClientsPage() {
  const { notify } = useToast();
  const [clients, setClients] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [cascadeTarget, setCascadeTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = async (page = pagination.page, searchValue = search) => {
    setLoading(true);
    setError("");
    try {
      const result = await listClients({ page, limit: PAGE_SIZE, ...(searchValue ? { search: searchValue } : {}) });
      setClients(result.clients);
      setPagination(result.pagination);
    } catch (requestError) {
      setError(getApiError(requestError, "Could not load clients."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setPagination((current) => ({ ...current, page: 1 }));
      void load(1, search);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  const openCreate = () => { setEditing(null); setFormOpen(true); };
  const openEdit = (client) => { setEditing(client); setFormOpen(true); };

  const saveClient = async (input) => {
    if (editing) await updateClient(editing._id, input);
    else await createClient(input);
    setFormOpen(false);
    setEditing(null);
    notify(editing ? "Client updated." : "Client created.");
    await load(1, search);
  };

  const removeClient = async (force = false) => {
    const target = force ? cascadeTarget : deleteTarget;
    if (!target) return;
    setDeleting(true);
    try {
      const result = await deleteClient(target._id, force);
      setDeleteTarget(null);
      setCascadeTarget(null);
      notify(force && result.cascaded ? `Client and ${result.cascaded.projects} project(s), ${result.cascaded.tasks} task(s) deleted.` : "Client deleted.");
      await load();
    } catch (requestError) {
      if (!force && requestError.response?.status === 409) {
        setDeleteTarget(null);
        setCascadeTarget(target);
      } else {
        notify(getApiError(requestError, "Could not delete client."), "error");
      }
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Clients"
        description="Keep your client contacts and company details organized."
        actions={<Button icon={Plus} onClick={openCreate}>Add client</Button>}
      />
      <section className="overflow-hidden rounded-xl border border-line bg-panel">
        <div className="flex flex-col gap-3 border-b border-line px-4 py-4 sm:flex-row sm:items-center sm:px-5">
          <div className="relative w-full sm:max-w-sm">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input className="field pl-9" type="search" aria-label="Search clients" placeholder="Search clients..." value={search} onChange={(event) => setSearch(event.target.value)} />
          </div>
          <span className="text-sm text-muted sm:ml-auto">{pagination.total} {pagination.total === 1 ? "client" : "clients"}</span>
        </div>
        {loading ? <LoadingState label="Loading clients..." /> : error ? <div className="p-5"><ErrorState message={error} onRetry={() => load()} /></div> : clients.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] border-collapse">
              <thead><tr className="table-head"><th className="px-5 py-3">Client</th><th className="px-5 py-3">Contact</th><th className="px-5 py-3">Website</th><th className="px-5 py-3 text-right">Actions</th></tr></thead>
              <tbody>
                {clients.map((client) => (
                  <tr key={client._id} className="group hover:bg-slate-50/70">
                    <td className="table-cell">
                      <Link to={`/clients/${client._id}`} className="flex items-center gap-3">
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent"><Building2 size={17} /></span>
                        <span className="min-w-0">
                          <span className="block truncate font-medium text-ink group-hover:text-accent">{client.companyName || client.name}</span>
                          {client.companyName && <span className="block truncate text-xs text-muted">{client.name}</span>}
                        </span>
                      </Link>
                    </td>
                    <td className="table-cell">
                      {client.email ? <a href={`mailto:${client.email}`} className="inline-flex items-center gap-1.5 text-muted hover:text-accent"><Mail size={14} />{client.email}</a> : <span className="text-muted">—</span>}
                      {client.phone && <span className="mt-1 block text-xs text-muted">{client.phone}</span>}
                    </td>
                    <td className="table-cell">{client.website ? <a href={client.website} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-muted hover:text-accent">{client.website.replace(/^https?:\/\//i, "").split(/[/?#]/)[0]}<ExternalLink size={13} /></a> : <span className="text-muted">—</span>}</td>
                    <td className="table-cell text-right">
                      <div className="inline-flex items-center">
                        <IconButton icon={Pencil} label={`Edit ${client.name}`} onClick={() => openEdit(client)} />
                        <IconButton icon={Trash2} label={`Delete ${client.name}`} onClick={() => setDeleteTarget(client)} className="hover:text-danger" />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <EmptyState title={search ? "No matching clients" : "No clients yet"} description={search ? "Try a different search term." : "Add a client to start organizing your agency work."} action={!search && <Button icon={Plus} onClick={openCreate}>Add your first client</Button>} />}
        {!loading && !error && pagination.total > 0 && <Pagination page={pagination.page} pages={pagination.pages} total={pagination.total} onChange={(page) => { setPagination((current) => ({ ...current, page })); void load(page); }} />}
      </section>

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? "Edit client" : "Add client"} description={editing ? "Update this client's details." : "Create a client record for your workspace."}>
        {formOpen && <ClientForm key={editing?._id || "new"} initial={editing} onSave={saveClient} onCancel={() => setFormOpen(false)} />}
      </Modal>
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void removeClient(false)}
        title="Delete client?"
        description={`Delete ${deleteTarget?.companyName || deleteTarget?.name || "this client"}? If it has projects, you'll be asked before any related records are removed.`}
        confirmLabel="Delete client"
        destructive
        busy={deleting}
      />
      <ConfirmDialog
        open={Boolean(cascadeTarget)}
        onClose={() => setCascadeTarget(null)}
        onConfirm={() => void removeClient(true)}
        title="Delete client and related records?"
        description="This client has projects. Continuing permanently deletes the client, all its projects and tasks, and records the cascade in activity. This cannot be undone."
        confirmLabel="Delete everything"
        destructive
        busy={deleting}
      />
    </>
  );
}
