import { useState } from "react";
import { getApiError } from "../api/http.js";
import { PRIORITIES, PROJECT_STATUSES, TASK_STATUSES, humanize, toDateInput } from "../lib/constants.js";
import { Button, Field } from "./ui.jsx";

function FormActions({ onCancel, saving, submitLabel }) {
  return (
    <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:justify-end">
      <Button variant="secondary" onClick={onCancel} disabled={saving}>Cancel</Button>
      <Button type="submit" disabled={saving}>{saving ? "Saving..." : submitLabel}</Button>
    </div>
  );
}

function useFormSubmit(onSave) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event, payload) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      await onSave(payload);
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setSaving(false);
    }
  };

  return { saving, error, submit };
}

const optionalText = (value) => value.trim() || null;
const dateValue = (value) => value ? `${value}T00:00:00.000Z` : null;

export function ClientForm({ initial, onSave, onCancel }) {
  const [values, setValues] = useState(() => ({
    name: initial?.name || "",
    companyName: initial?.companyName || "",
    email: initial?.email || "",
    phone: initial?.phone || "",
    website: initial?.website || "",
    notes: initial?.notes || "",
  }));
  const { saving, error, submit } = useFormSubmit(onSave);
  const set = (field) => (event) => setValues((current) => ({ ...current, [field]: event.target.value }));

  return (
    <form className="space-y-4" onSubmit={(event) => submit(event, {
      name: values.name.trim(),
      companyName: optionalText(values.companyName),
      email: optionalText(values.email),
      phone: optionalText(values.phone),
      website: optionalText(values.website),
      notes: optionalText(values.notes),
    })}>
      {error && <p className="rounded-lg bg-danger-soft px-3 py-2.5 text-sm text-danger" role="alert">{error}</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Contact name" required>
          <input className="field" name="name" autoComplete="name" maxLength={120} required value={values.name} onChange={set("name")} />
        </Field>
        <Field label="Company">
          <input className="field" name="companyName" maxLength={120} value={values.companyName} onChange={set("companyName")} />
        </Field>
        <Field label="Email">
          <input className="field" type="email" name="email" autoComplete="email" maxLength={254} value={values.email} onChange={set("email")} />
        </Field>
        <Field label="Phone">
          <input className="field" type="tel" name="phone" maxLength={40} value={values.phone} onChange={set("phone")} />
        </Field>
      </div>
      <Field label="Website" hint="Include https:// or http://">
        <input className="field" type="url" name="website" maxLength={300} value={values.website} onChange={set("website")} />
      </Field>
      <Field label="Notes">
        <textarea className="field min-h-24 resize-y" name="notes" maxLength={5000} value={values.notes} onChange={set("notes")} />
      </Field>
      <FormActions onCancel={onCancel} saving={saving} submitLabel={initial ? "Save changes" : "Create client"} />
    </form>
  );
}

export function ProjectForm({ initial, clients, onSave, onCancel }) {
  const [values, setValues] = useState(() => ({
    clientId: initial?.clientId || "",
    name: initial?.name || "",
    description: initial?.description || "",
    startDate: toDateInput(initial?.startDate),
    dueDate: toDateInput(initial?.dueDate),
    status: initial?.status || "planning",
    priority: initial?.priority || "medium",
    budget: initial?.budget ?? "",
  }));
  const { saving, error, submit } = useFormSubmit(onSave);
  const [dateError, setDateError] = useState("");
  const set = (field) => (event) => setValues((current) => ({ ...current, [field]: event.target.value }));

  const handleSubmit = (event) => {
    if (values.startDate && values.dueDate && values.dueDate < values.startDate) {
      event.preventDefault();
      setDateError("Due date must be on or after the start date.");
      return;
    }
    setDateError("");
    void submit(event, {
      clientId: values.clientId,
      name: values.name.trim(),
      description: optionalText(values.description),
      startDate: dateValue(values.startDate),
      dueDate: dateValue(values.dueDate),
      status: values.status,
      priority: values.priority,
      budget: values.budget === "" ? null : Number(values.budget),
    });
  };

  return (
    <form className="space-y-4" onSubmit={handleSubmit}>
      {(error || dateError) && <p className="rounded-lg bg-danger-soft px-3 py-2.5 text-sm text-danger" role="alert">{dateError || error}</p>}
      <Field label="Client" required>
        <select className="field" name="clientId" required value={values.clientId} onChange={set("clientId")}>
          <option value="">Select a client</option>
          {clients.map((client) => <option key={client._id} value={client._id}>{client.companyName || client.name}</option>)}
        </select>
      </Field>
      <Field label="Project name" required>
        <input className="field" name="name" maxLength={120} required value={values.name} onChange={set("name")} />
      </Field>
      <Field label="Description">
        <textarea className="field min-h-20 resize-y" name="description" maxLength={5000} value={values.description} onChange={set("description")} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Start date">
          <input className="field" type="date" name="startDate" value={values.startDate} onChange={set("startDate")} />
        </Field>
        <Field label="Due date">
          <input className="field" type="date" name="dueDate" value={values.dueDate} onChange={set("dueDate")} />
        </Field>
        <Field label="Status">
          <select className="field" name="status" value={values.status} onChange={set("status")}>
            {PROJECT_STATUSES.map((status) => <option key={status} value={status}>{humanize(status)}</option>)}
          </select>
        </Field>
        <Field label="Priority">
          <select className="field" name="priority" value={values.priority} onChange={set("priority")}>
            {PRIORITIES.map((priority) => <option key={priority} value={priority}>{humanize(priority)}</option>)}
          </select>
        </Field>
        <Field label="Budget" hint="Enter the budget amount in your preferred currency.">
          <input className="field" type="number" min="0" step="0.01" name="budget" value={values.budget} onChange={set("budget")} />
        </Field>
      </div>
      <FormActions onCancel={onCancel} saving={saving} submitLabel={initial ? "Save changes" : "Create project"} />
    </form>
  );
}

export function TaskForm({ initial, projects, onSave, onCancel }) {
  const [values, setValues] = useState(() => ({
    projectId: initial?.projectId || "",
    title: initial?.title || "",
    description: initial?.description || "",
    assignedMember: initial?.assignedMember || "",
    status: initial?.status || "todo",
    priority: initial?.priority || "medium",
    dueDate: toDateInput(initial?.dueDate),
  }));
  const { saving, error, submit } = useFormSubmit(onSave);
  const set = (field) => (event) => setValues((current) => ({ ...current, [field]: event.target.value }));

  return (
    <form className="space-y-4" onSubmit={(event) => submit(event, {
      projectId: values.projectId,
      title: values.title.trim(),
      description: optionalText(values.description),
      assignedMember: optionalText(values.assignedMember),
      status: values.status,
      priority: values.priority,
      dueDate: dateValue(values.dueDate),
    })}>
      {error && <p className="rounded-lg bg-danger-soft px-3 py-2.5 text-sm text-danger" role="alert">{error}</p>}
      <Field label="Project" required>
        <select className="field" name="projectId" required value={values.projectId} onChange={set("projectId")}>
          <option value="">Select a project</option>
          {projects.map((project) => <option key={project._id} value={project._id}>{project.name}</option>)}
        </select>
      </Field>
      <Field label="Task title" required>
        <input className="field" name="title" maxLength={200} required value={values.title} onChange={set("title")} />
      </Field>
      <Field label="Description">
        <textarea className="field min-h-20 resize-y" name="description" maxLength={5000} value={values.description} onChange={set("description")} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Assignee" hint="Leave blank to unassign.">
          <input className="field" name="assignedMember" maxLength={120} value={values.assignedMember} onChange={set("assignedMember")} />
        </Field>
        <Field label="Due date">
          <input className="field" type="date" name="dueDate" value={values.dueDate} onChange={set("dueDate")} />
        </Field>
        <Field label="Status">
          <select className="field" name="status" value={values.status} onChange={set("status")}>
            {TASK_STATUSES.map((status) => <option key={status} value={status}>{humanize(status)}</option>)}
          </select>
        </Field>
        <Field label="Priority">
          <select className="field" name="priority" value={values.priority} onChange={set("priority")}>
            {PRIORITIES.map((priority) => <option key={priority} value={priority}>{humanize(priority)}</option>)}
          </select>
        </Field>
      </div>
      <FormActions onCancel={onCancel} saving={saving} submitLabel={initial ? "Save changes" : "Create task"} />
    </form>
  );
}
