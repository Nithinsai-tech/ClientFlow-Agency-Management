import { Client } from "../models/Client.js";
import { Project } from "../models/Project.js";
import { Task } from "../models/Task.js";
import { PRIORITIES, PROJECT_STATUSES } from "../models/businessEnums.js";
import { recordActivities } from "./activityService.js";
import {
  escapeRegex,
  getPagination,
  pickDefined,
  requireChanges,
  toPublicDocument,
  toObjectId,
} from "../utils/business.js";
import { ConflictError, NotFoundError, ValidationError } from "../utils/errors.js";
import { withTransaction } from "../utils/transactions.js";

const PROJECT_FIELDS = [
  "clientId",
  "name",
  "description",
  "startDate",
  "dueDate",
  "status",
  "priority",
  "budget",
];
async function bumpClientRelation(clientId, userId, session) {
  const result = await Client.updateOne(
    { _id: clientId, userId },
    { $inc: { relationVersion: 1 } },
    { session, timestamps: false },
  );
  if (result.matchedCount !== 1) throw new NotFoundError("Client not found");
}

function assertDateOrder(startDate, dueDate) {
  if (startDate && dueDate && new Date(startDate) > new Date(dueDate)) {
    throw new ValidationError("Validation failed", [
      { path: "dueDate", message: "Due date must be on or after the start date" },
    ]);
  }
}

export async function listProjects(userId, filters = {}) {
  const ownerId = toObjectId(userId, "userId");
  const { page, limit, skip } = getPagination(filters);
  const query = { userId: ownerId };
  if (filters.clientId) query.clientId = toObjectId(filters.clientId, "clientId");
  if (filters.status) query.status = filters.status;
  if (filters.priority) query.priority = filters.priority;
  if (filters.search) {
    const search = new RegExp(escapeRegex(filters.search), "i");
    query.$or = [{ name: search }, { description: search }];
  }
  if (filters.dueBefore || filters.dueAfter) {
    query.dueDate = {};
    if (filters.dueBefore) query.dueDate.$lte = new Date(filters.dueBefore);
    if (filters.dueAfter) query.dueDate.$gte = new Date(filters.dueAfter);
  }

  const [projects, total] = await Promise.all([
    Project.find(query).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit).lean(),
    Project.countDocuments(query),
  ]);
  return { projects, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
}

export async function getProject(userId, projectId) {
  const ownerId = toObjectId(userId, "userId");
  const id = toObjectId(projectId, "id");
  const project = await Project.findOne({ _id: id, userId: ownerId }).lean();
  if (!project) throw new NotFoundError("Project not found");
  return { project };
}

export async function createProject(userId, input, { source = "dashboard" } = {}) {
  const ownerId = toObjectId(userId, "userId");
  const fields = pickDefined(input, PROJECT_FIELDS);
  const clientId = toObjectId(fields.clientId, "clientId");
  fields.clientId = clientId;
  if (!fields.name?.trim()) {
    throw new ValidationError("Validation failed", [
      { path: "name", message: "Name is required" },
    ]);
  }
  assertDateOrder(fields.startDate, fields.dueDate);

  return withTransaction(async (session) => {
    await bumpClientRelation(clientId, ownerId, session);
    const project = new Project({ userId: ownerId, ...fields });
    await project.save({ session });
    await recordActivities(session, [{
      userId: ownerId,
      type: "project_created",
      entityType: "project",
      entityId: project._id,
      summary: `Created project "${project.name}"`,
    }], source);
    return { project: toPublicDocument(project) };
  });
}

export async function updateProject(userId, projectId, input, { source = "dashboard" } = {}) {
  const ownerId = toObjectId(userId, "userId");
  const id = toObjectId(projectId, "id");
  const changes = pickDefined(input, PROJECT_FIELDS);
  requireChanges(changes);
  if (Object.hasOwn(changes, "name") && !changes.name?.trim()) {
    throw new ValidationError("Validation failed", [
      { path: "name", message: "Name cannot be empty" },
    ]);
  }
  if (Object.hasOwn(changes, "clientId")) {
    changes.clientId = toObjectId(changes.clientId, "clientId");
  }

  return withTransaction(async (session) => {
    const project = await Project.findOne({ _id: id, userId: ownerId }).session(session);
    if (!project) throw new NotFoundError("Project not found");

    const nextClientId = changes.clientId || project.clientId;
    assertDateOrder(
      Object.hasOwn(changes, "startDate") ? changes.startDate : project.startDate,
      Object.hasOwn(changes, "dueDate") ? changes.dueDate : project.dueDate,
    );
    if (Object.hasOwn(changes, "clientId") && String(nextClientId) === String(project.clientId)) {
      await bumpClientRelation(nextClientId, ownerId, session);
    } else if (String(nextClientId) !== String(project.clientId)) {
      await bumpClientRelation(project.clientId, ownerId, session);
      await bumpClientRelation(nextClientId, ownerId, session);
    }

    const oldStatus = project.status;
    Object.assign(project, changes);
    await project.save({ session });
    const changedStatus = oldStatus !== project.status;
    await recordActivities(session, [{
      userId: ownerId,
      type: changedStatus ? "status_changed" : "project_updated",
      entityType: "project",
      entityId: project._id,
      summary: changedStatus
        ? `Changed project "${project.name}" status to ${project.status}`
        : `Updated project "${project.name}"`,
    }], source);
    return { project: toPublicDocument(project) };
  });
}

export async function deleteProject(userId, projectId, { force = false, source = "dashboard" } = {}) {
  const ownerId = toObjectId(userId, "userId");
  const id = toObjectId(projectId, "id");

  return withTransaction(async (session) => {
    const project = await Project.findOne({ _id: id, userId: ownerId }).session(session);
    if (!project) throw new NotFoundError("Project not found");
    const tasks = await Task.find({ userId: ownerId, projectId: id })
      .select("_id title")
      .session(session)
      .lean();
    if (tasks.length && !force) {
      throw new ConflictError("Project has tasks; use force=true to delete its tasks");
    }

    if (force && tasks.length) {
      await Task.deleteMany({ userId: ownerId, projectId: id }, { session });
    }
    const deletion = await Project.deleteOne({ _id: id, userId: ownerId }, { session });
    if (deletion.deletedCount !== 1) throw new NotFoundError("Project not found");

    await recordActivities(session, [
      ...tasks.map((task) => ({
        userId: ownerId,
        type: "task_deleted",
        entityType: "task",
        entityId: task._id,
        summary: `Deleted task "${task.title}" during project cascade`,
      })),
      {
        userId: ownerId,
        type: "project_deleted",
        entityType: "project",
        entityId: project._id,
        summary: `Deleted project "${project.name}"`,
      },
    ], source);
    return { deleted: true, cascaded: { tasks: tasks.length } };
  });
}
