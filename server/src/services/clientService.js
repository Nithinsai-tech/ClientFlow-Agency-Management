import { Client } from "../models/Client.js";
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
import { ConflictError, NotFoundError, ValidationError } from "../utils/errors.js";
import { withTransaction } from "../utils/transactions.js";

const CLIENT_FIELDS = ["name", "companyName", "email", "phone", "website", "notes"];

export async function listClients(userId, filters = {}) {
  const ownerId = toObjectId(userId, "userId");
  const { page, limit, skip } = getPagination(filters);
  const query = { userId: ownerId };
  if (filters.search) {
    const search = new RegExp(escapeRegex(filters.search), "i");
    query.$or = [
      { name: search },
      { companyName: search },
      { email: search },
    ];
  }

  const [clients, total] = await Promise.all([
    Client.find(query).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit).lean(),
    Client.countDocuments(query),
  ]);
  return { clients, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
}

export async function getClient(userId, clientId) {
  const ownerId = toObjectId(userId, "userId");
  const id = toObjectId(clientId, "id");
  const client = await Client.findOne({ _id: id, userId: ownerId }).lean();
  if (!client) throw new NotFoundError("Client not found");
  return { client };
}

export async function createClient(userId, input, { source = "dashboard" } = {}) {
  const ownerId = toObjectId(userId, "userId");
  const fields = pickDefined(input, CLIENT_FIELDS);
  if (!fields.name?.trim()) {
    throw new ValidationError("Validation failed", [
      { path: "name", message: "Name is required" },
    ]);
  }

  return withTransaction(async (session) => {
    const client = new Client({ userId: ownerId, ...fields });
    await client.save({ session });
    await recordActivities(session, [{
      userId: ownerId,
      type: "client_created",
      entityType: "client",
      entityId: client._id,
      summary: `Created client "${client.name}"`,
    }], source);
    return { client: toPublicDocument(client) };
  });
}

export async function updateClient(userId, clientId, input, { source = "dashboard" } = {}) {
  const ownerId = toObjectId(userId, "userId");
  const id = toObjectId(clientId, "id");
  const changes = pickDefined(input, CLIENT_FIELDS);
  requireChanges(changes);
  if (Object.hasOwn(changes, "name") && !changes.name?.trim()) {
    throw new ValidationError("Validation failed", [
      { path: "name", message: "Name cannot be empty" },
    ]);
  }

  return withTransaction(async (session) => {
    const client = await Client.findOne({ _id: id, userId: ownerId }).session(session);
    if (!client) throw new NotFoundError("Client not found");
    Object.assign(client, changes);
    await client.save({ session });
    await recordActivities(session, [{
      userId: ownerId,
      type: "client_updated",
      entityType: "client",
      entityId: client._id,
      summary: `Updated client "${client.name}"`,
    }], source);
    return { client: toPublicDocument(client) };
  });
}

export async function deleteClient(userId, clientId, { force = false, source = "dashboard" } = {}) {
  const ownerId = toObjectId(userId, "userId");
  const id = toObjectId(clientId, "id");

  return withTransaction(async (session) => {
    const client = await Client.findOne({ _id: id, userId: ownerId }).session(session);
    if (!client) throw new NotFoundError("Client not found");

    const projects = await Project.find({ userId: ownerId, clientId: id })
      .select("_id name")
      .session(session)
      .lean();
    if (projects.length && !force) {
      throw new ConflictError("Client has projects; use force=true to delete its projects and tasks");
    }

    const projectIds = projects.map((project) => project._id);
    const tasks = projectIds.length
      ? await Task.find({ userId: ownerId, projectId: { $in: projectIds } })
          .select("_id title")
          .session(session)
          .lean()
      : [];

    if (force) {
      if (projectIds.length) {
        await Task.deleteMany({ userId: ownerId, projectId: { $in: projectIds } }, { session });
        await Project.deleteMany({ userId: ownerId, clientId: id }, { session });
      }
    }

    const deletion = await Client.deleteOne({ _id: id, userId: ownerId }, { session });
    if (deletion.deletedCount !== 1) throw new NotFoundError("Client not found");

    const activities = [
      ...tasks.map((task) => ({
        userId: ownerId,
        type: "task_deleted",
        entityType: "task",
        entityId: task._id,
        summary: `Deleted task "${task.title}" during client cascade`,
      })),
      ...projects.map((project) => ({
        userId: ownerId,
        type: "project_deleted",
        entityType: "project",
        entityId: project._id,
        summary: `Deleted project "${project.name}" during client cascade`,
      })),
      {
        userId: ownerId,
        type: "client_deleted",
        entityType: "client",
        entityId: client._id,
        summary: `Deleted client "${client.name}"`,
      },
    ];
    await recordActivities(session, activities, source);

    return {
      deleted: true,
      cascaded: { projects: projects.length, tasks: tasks.length },
    };
  });
}
