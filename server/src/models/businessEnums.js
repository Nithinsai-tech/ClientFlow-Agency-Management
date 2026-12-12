export const PROJECT_STATUSES = Object.freeze([
  "planning",
  "active",
  "on_hold",
  "completed",
  "cancelled",
]);
export const TASK_STATUSES = Object.freeze(["todo", "in_progress", "review", "completed"]);
export const PRIORITIES = Object.freeze(["low", "medium", "high", "urgent"]);
export const ACTIVITY_TYPES = Object.freeze([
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
]);
export const ACTIVITY_ENTITY_TYPES = Object.freeze(["client", "project", "task"]);
