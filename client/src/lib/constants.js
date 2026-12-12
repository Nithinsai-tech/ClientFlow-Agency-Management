export const PROJECT_STATUSES = [
  "planning",
  "active",
  "on_hold",
  "completed",
  "cancelled",
];

export const TASK_STATUSES = ["todo", "in_progress", "review", "completed"];
export const PRIORITIES = ["low", "medium", "high", "urgent"];

export const ACTIVITY_TYPES = [
  "client_created",
  "client_updated",
  "client_deleted",
  "project_created",
  "project_updated",
  "project_deleted",
  "task_created",
  "task_updated",
  "task_assigned",
  "task_deleted",
  "status_changed",
];

export const ENTITY_TYPES = ["client", "project", "task"];

export function humanize(value = "") {
  return value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function formatDate(value, options = { dateStyle: "medium" }) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  const formatOptions = options.timeStyle ? options : { ...options, timeZone: "UTC" };
  return new Intl.DateTimeFormat(undefined, formatOptions).format(date);
}

export function toDateInput(value) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString().slice(0, 10);
}
