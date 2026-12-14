import { useState } from "react";
import { Check, Copy, EyeOff, KeyRound, RotateCw, ShieldCheck } from "lucide-react";
import { rotateMcpToken } from "../api/auth.js";
import { getMcpEndpoint } from "../api/mcp.js";
import { getApiError } from "../api/http.js";
import { Button, ConfirmDialog, PageHeader } from "../components/ui.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useToast } from "../context/ToastContext.jsx";

const MCP_TOOLS = [
  ["create_client", "Create a client owned by the authenticated user."],
  ["list_clients", "List the authenticated user's clients with pagination and optional search."],
  ["update_client", "Update a client owned by the authenticated user."],
  ["create_project", "Create a project under a client owned by the authenticated user."],
  ["list_projects", "List the authenticated user's projects with pagination and supported filters."],
  ["get_project_details", "Get a project owned by the authenticated user and its first page of associated tasks."],
  ["update_project", "Update a project owned by the authenticated user; any new client must also be owned by that user."],
  ["create_task", "Create a task under a project owned by the authenticated user."],
  ["list_tasks", "List the authenticated user's tasks with pagination and supported filters."],
  ["update_task", "Update a task owned by the authenticated user; any new project must also be owned by that user."],
  ["assign_task", "Assign a task owned by the authenticated user to a team member."],
  ["get_dashboard_summary", "Get the authenticated user's dashboard summary."],
];

export default function SettingsPage() {
  const { user, updateUser } = useAuth();
  const { notify } = useToast();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [rotating, setRotating] = useState(false);
  const [token, setToken] = useState("");
  const [copied, setCopied] = useState(false);

  const copyValue = async (value, label) => {
    try {
      await navigator.clipboard.writeText(value);
      notify(`${label} copied to clipboard.`);
      return true;
    } catch {
      notify(`Clipboard access is unavailable. Select and copy the ${label.toLowerCase()} manually.`, "error");
      return false;
    }
  };

  const rotate = async () => {
    setRotating(true);
    try {
      const result = await rotateMcpToken();
      setToken(result.mcpToken);
      if (result.user) updateUser(result.user);
      setConfirmOpen(false);
      setCopied(false);
      notify("New MCP token created. Copy it now; it won't be shown again.");
    } catch (error) {
      notify(getApiError(error, "Could not rotate the MCP token."), "error");
    } finally {
      setRotating(false);
    }
  };

  const copyToken = async () => {
    if (await copyValue(token, "MCP token")) setCopied(true);
  };

  return (
    <>
      <PageHeader title="Settings" description="Manage workspace access and your Model Context Protocol connection." />
      <div className="grid gap-5 xl:grid-cols-[220px_minmax(0,1fr)]">
        <nav className="h-fit rounded-xl border border-line bg-panel p-3" aria-label="Settings sections">
          <p className="px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">Settings</p>
          <a href="#profile" className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm text-muted transition hover:bg-slate-100 hover:text-ink"><ShieldCheck size={16} /> Profile</a>
          <a href="#mcp-integration" className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm text-muted transition hover:bg-slate-100 hover:text-ink"><KeyRound size={16} /> MCP integration</a>
        </nav>
        <div className="space-y-5">
        <section id="profile" className="scroll-mt-24 rounded-xl border border-line bg-panel p-5">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-lg bg-accent-soft text-accent"><ShieldCheck size={19} /></span>
            <div><h2 className="text-sm font-semibold text-ink">Account</h2><p className="mt-0.5 text-xs text-muted">Your signed-in workspace identity</p></div>
          </div>
          <dl className="mt-5 space-y-4 border-t border-line pt-4">
            <div><dt className="text-xs text-muted">Name</dt><dd className="mt-1 text-sm font-medium text-ink">{user?.name || "—"}</dd></div>
            <div><dt className="text-xs text-muted">Email</dt><dd className="mt-1 break-all text-sm font-medium text-ink">{user?.email || "—"}</dd></div>
            <div><dt className="text-xs text-muted">Agency</dt><dd className="mt-1 text-sm font-medium text-ink">{user?.agencyName || "—"}</dd></div>
          </dl>
        </section>

        <section id="mcp-integration" className="scroll-mt-24 rounded-xl border border-line bg-panel p-5">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-lg bg-accent-soft text-accent"><KeyRound size={19} /></span>
            <div><h2 className="text-sm font-semibold text-ink">MCP access</h2><p className="mt-0.5 text-xs text-muted">Connect an MCP-compatible assistant to ClientFlow</p></div>
          </div>
          <div className="mt-5 space-y-4 border-t border-line pt-4">
            <div>
              <p className="text-xs font-medium text-muted">MCP endpoint</p>
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                <code className="break-all rounded-md bg-slate-50 px-2.5 py-2 text-sm text-ink">{getMcpEndpoint()}</code>
                <Button variant="secondary" icon={Copy} onClick={() => void copyValue(getMcpEndpoint(), "MCP endpoint")}>Copy endpoint</Button>
              </div>
            </div>
            <div className="rounded-lg border border-line bg-slate-50 p-3.5">
              <p className="text-xs font-semibold text-ink">Authentication header</p>
              <code className="mt-2 block break-all text-xs text-muted">Authorization: Bearer &lt;your MCP token&gt;</code>
              <p className="mt-2 text-xs leading-5 text-muted">Send the token only in this HTTP header. Do not put it in a URL, source file, or logs.</p>
            </div>
            <div className="rounded-lg border border-warning/20 bg-warning-soft p-3.5 text-sm leading-5 text-warning">
              A token cannot be retrieved after it is created. Rotating it immediately invalidates the previous token; copy and store the new token in your assistant's secure configuration.
            </div>
            <Button variant="secondary" icon={RotateCw} onClick={() => setConfirmOpen(true)}>Rotate MCP token</Button>
            {token && (
              <div className="rounded-xl border border-positive/20 bg-positive-soft p-4">
                <div className="flex items-center justify-between gap-3">
                  <div><p className="text-sm font-semibold text-positive">New token — copy it now</p><p className="mt-1 text-xs text-muted">This value is held only in this page's memory.</p></div>
                  <div className="flex shrink-0 gap-2">
                    <Button variant="secondary" icon={copied ? Check : Copy} onClick={() => void copyToken()}>{copied ? "Copied" : "Copy token"}</Button>
                    <Button variant="ghost" icon={EyeOff} onClick={() => { setToken(""); setCopied(false); }}>Hide</Button>
                  </div>
                </div>
                <textarea className="field mt-3 min-h-20 resize-y font-mono text-xs" aria-label="New MCP token" readOnly value={token} onFocus={(event) => event.target.select()} />
              </div>
            )}
          </div>
        </section>
        <section className="overflow-hidden rounded-xl border border-line bg-panel">
        <div className="border-b border-line px-5 py-4">
          <h2 className="text-sm font-semibold text-ink">Available MCP tools</h2>
          <p className="mt-1 text-xs text-muted">The existing MCP endpoint exposes these 12 authenticated tools.</p>
        </div>
        <ol className="grid gap-px bg-line sm:grid-cols-2 xl:grid-cols-3">
          {MCP_TOOLS.map(([name, description], index) => (
            <li key={name} className="flex min-h-24 gap-3 bg-panel px-5 py-4">
              <span className="mt-0.5 text-xs font-medium tabular-nums text-slate-400">{String(index + 1).padStart(2, "0")}</span>
              <div className="min-w-0">
                <code className="text-xs font-semibold text-ink">{name}</code>
                <p className="mt-1.5 text-xs leading-5 text-muted">{description}</p>
              </div>
            </li>
          ))}
        </ol>
        </section>
        </div>
      </div>
      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => void rotate()}
        title="Rotate MCP token?"
        description="Any assistant using your current MCP token will lose access immediately. You will need to update its configuration with the new token."
        confirmLabel="Rotate token"
        busy={rotating}
      />
    </>
  );
}
