import { Project } from "../models/Project.js";
import { Task } from "../models/Task.js";
import { recordActivities } from "./activityService.js";
import {
  escapeRegex,
  getPagination,
  pickDefined,
  requireChanges,
  toPublicDocument,
  toObjectId,
} from "../utils/business.js";
import { NotFoundError, ValidationError } from "../utils/errors.js";
import { withTransaction } from "../utils/transactions.js";

const TASK_FIELDS = [
  "projectId",
  "title",
  "description",
  "assignedMember",
  "status",
  "priority",
  "dueDate",
];

async function bumpProjectRelation(projectId, userId, session) {
  const result = await Project.updateOne(
    { _id: projectId, userId },
    { $inc: { relationVersion: 1 } },
    { session, timestamps: false },
  );
  if (result.matchedCount !== 1) throw new NotFoundError("Project not found");
}

export async function listTasks(userId, filters = {}) {
  const ownerId = toObjectId(userId, "userId");
  const { page, limit, skip } = getPagination(filters);
  const query = { userId: ownerId };
  if (filters.projectId) query.projectId = toObjectId(filters.projectId, "projectId");
  if (filters.status) query.status = filters.status;
  if (filters.priority) query.priority = filters.priority;
  if (filters.assignedMember) query.assignedMember = filters.assignedMember;
  if (filters.search) {
    const search = new RegExp(escapeRegex(filters.search), "i");
    query.$or = [{ title: search }, { description: search }];
  }
  if (filters.dueBefore || filters.dueAfter) {
    query.dueDate = {};
    if (filters.dueBefore) query.dueDate.$lte = new Date(filters.dueBefore);
    if (filters.dueAfter) query.dueDate.$gte = new Date(filters.dueAfter);
  }

  const [tasks, total] = await Promise.all([
    Task.find(query).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit).lean(),
    Task.countDocuments(query),
  ]);
  return { tasks, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
}

export async function getTask(userId, taskId) {
  const ownerId = toObjectId(userId, "userId");
  const id = toObjectId(taskId, "id");
  const task = await Task.findOne({ _id: id, userId: ownerId }).lean();
  if (!task) throw new NotFoundError("Task not found");
  return { task };
}

export async function createTask(userId, input, { source = "dashboard" } = {}) {
  const ownerId = toObjectId(userId, "userId");
  const fields = pickDefined(input, TASK_FIELDS);
  const projectId = toObjectId(fields.projectId, "projectId");
  fields.projectId = projectId;
  if (!fields.title?.trim()) {
    throw new ValidationError("Validation failed", [
      { path: "title", message: "Title is required" },
    ]);
  }

  return withTransaction(async (session) => {
    await bumpProjectRelation(projectId, ownerId, session);
    const task = new Task({ userId: ownerId, ...fields });
    await task.save({ session });
    await recordActivities(session, [{
      userId: ownerId,
      type: "task_created",
      entityType: "task",
      entityId: task._id,
      summary: `Created task "${task.title}"`,
    }], source);
    return { task: toPublicDocument(task) };
  });
}

export async function updateTask(userId, taskId, input, { source = "dashboard" } = {}) {
  const ownerId = toObjectId(userId, "userId");
  const id = toObjectId(taskId, "id");
  const changes = pickDefined(input, TASK_FIELDS);
  requireChanges(changes);
  if (Object.hasOwn(changes, "title") && !changes.title?.trim()) {
    throw new ValidationError("Validation failed", [
      { path: "title", message: "Title cannot be empty" },
    ]);
  }
  if (Object.hasOwn(changes, "projectId")) {
    changes.projectId = toObjectId(changes.projectId, "projectId");
  }

  return withTransaction(async (session) => {
    const task = await Task.findOne({ _id: id, userId: ownerId }).session(session);
    if (!task) throw new NotFoundError("Task not found");
    const nextProjectId = changes.projectId || task.projectId;
    if (Object.hasOwn(changes, "projectId") && String(nextProjectId) === String(task.projectId)) {
      await bumpProjectRelation(nextProjectId, ownerId, session);
    } else if (String(nextProjectId) !== String(task.projectId)) {
      await bumpProjectRelation(task.projectId, ownerId, session);
      await bumpProjectRelation(nextProjectId, ownerId, session);
    }

    const oldStatus = task.status;
    const oldAssignee = task.assignedMember || "";
    Object.assign(task, changes);
    await task.save({ session });

    let type = "task_updated";
    let summary = `Updated task "${task.title}"`;
    if (oldAssignee !== (task.assignedMember || "")) {
      type = "task_assigned";
      summary = `Updated assignment for task "${task.title}"`;
    } else if (oldStatus !== task.status) {
      type = "status_changed";
      summary = `Changed task "${task.title}" status to ${task.status}`;
    }
    await recordActivities(session, [{
      userId: ownerId,
      type,
      entityType: "task",
      entityId: task._id,
      summary,
    }], source);
    return { task: toPublicDocument(task) };
  });
}

export async function deleteTask(userId, taskId, { source = "dashboard" } = {}) {
  const ownerId = toObjectId(userId, "userId");
  const id = toObjectId(taskId, "id");

  return withTransaction(async (session) => {
    const task = await Task.findOne({ _id: id, userId: ownerId }).session(session);
    if (!task) throw new NotFoundError("Task not found");
    const deletion = await Task.deleteOne({ _id: id, userId: ownerId }, { session });
    if (deletion.deletedCount !== 1) throw new NotFoundError("Task not found");
    await recordActivities(session, [{
      userId: ownerId,
      type: "task_deleted",
      entityType: "task",
      entityId: task._id,
      summary: `Deleted task "${task.title}"`,
    }], source);
    return { deleted: true };
  });
}
