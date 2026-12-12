import { z } from "zod/v4";
import { PRIORITIES, PROJECT_STATUSES, TASK_STATUSES } from "../models/businessEnums.js";
import { redact } from "../utils/redact.js";
import { createClient, listClients, updateClient } from "../services/clientService.js";
import { getDashboardSummary } from "../services/dashboardService.js";
import { getProject, createProject, listProjects, updateProject } from "../services/projectService.js";
import { createTask, listTasks, updateTask } from "../services/taskService.js";

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Must be a valid MongoDB ObjectId");
const page = z.number().int().min(1).max(1_000_000).optional();
const limit = z.number().int().min(1).max(100).optional();
const search = z.string().trim().max(100).optional();
const date = z.iso.date();
const email = z.email().max(254).transform((value) => value.toLowerCase());
const website = z.string().url().max(300).refine(
  (value) => /^https?:\/\//i.test(value),
  "Website must be an http or https URL",
);
const priority = z.enum(PRIORITIES);
const responseSchema = z.object({
  success: z.boolean(),
  message: z.string(),
  data: z.unknown().optional(),
}).strict();

function result(message, data, success = true) {
  const safeData = data === undefined ? undefined : JSON.parse(JSON.stringify(data));
  const structuredContent = {
    success,
    message,
    ...(safeData === undefined ? {} : { data: safeData }),
  };
  const text = safeData === undefined
    ? message
    : `${message}\n${JSON.stringify(safeData, null, 2)}`;

  return {
    content: [{ type: "text", text }],
    structuredContent,
    ...(success ? {} : { isError: true }),
  };
}

function handleToolError(error) {
  const operational = Boolean(error?.isOperational) && error.statusCode < 500;
  if (!operational) {
    console.error(redact(error?.stack || error?.message || "Unexpected MCP tool error"));
  }

  let message = operational
    ? error.message
    : "The operation could not be completed due to a server error.";
  if (operational && error.fields?.length) {
    const details = error.fields
      .map(({ path, message: detail }) => `${path}: ${detail}`)
      .join("; ");
    message = `${message}: ${details}`;
  }
  return result(message, operational && error.fields?.length ? { fields: error.fields } : undefined, false);
}

function register(server, name, description, inputSchema, handler) {
  server.registerTool(
    name,
    { description, inputSchema, outputSchema: responseSchema },
    async (input) => {
      try {
        const { message, data } = await handler(input);
        return result(message, data);
      } catch (error) {
        return handleToolError(error);
      }
    },
  );
}

const clientFields = {
  name: z.string().trim().min(1).max(120),
  companyName: z.string().trim().max(120).optional(),
  email: email.optional(),
  phone: z.string().trim().max(40).optional(),
  website: website.optional(),
  notes: z.string().trim().max(5000).optional(),
};

const clientUpdateFields = {
  name: clientFields.name.optional(),
  companyName: clientFields.companyName,
  email: clientFields.email,
  phone: clientFields.phone,
  website: clientFields.website,
  notes: clientFields.notes,
};

const projectFields = {
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(5000).optional(),
  startDate: date.optional(),
  dueDate: date.optional(),
  status: z.enum(PROJECT_STATUSES).optional(),
  priority: priority.optional(),
  budget: z.number().finite().min(0).optional(),
};

const taskFields = {
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(5000).optional(),
  assignedMember: z.string().trim().max(120).optional(),
  status: z.enum(TASK_STATUSES).optional(),
  priority: priority.optional(),
  dueDate: date.optional(),
};

export function registerTools(server, userId) {
  register(
    server,
    "create_client",
    "Create a client owned by the authenticated user.",
    z.object(clientFields).strict(),
    async (input) => ({
      message: "Client created.",
      data: await createClient(userId, input, { source: "mcp" }),
    }),
  );

  register(
    server,
    "list_clients",
    "List the authenticated user's clients with pagination and optional search.",
    z.object({ page, limit, search }).strict(),
    async (input) => ({
      message: "Clients retrieved.",
      data: await listClients(userId, input),
    }),
  );

  register(
    server,
    "update_client",
    "Update a client owned by the authenticated user.",
    z.object({ clientId: objectId, ...clientUpdateFields }).strict().refine(
      ({ clientId, ...changes }) => Object.keys(changes).length > 0,
      "At least one client field must be provided",
    ),
    async ({ clientId, ...changes }) => ({
      message: "Client updated.",
      data: await updateClient(userId, clientId, changes, { source: "mcp" }),
    }),
  );

  register(
    server,
    "create_project",
    "Create a project under a client owned by the authenticated user.",
    z.object({ clientId: objectId, ...projectFields }).strict(),
    async (input) => ({
      message: "Project created.",
      data: await createProject(userId, input, { source: "mcp" }),
    }),
  );

  register(
    server,
    "list_projects",
    "List the authenticated user's projects with pagination and supported filters.",
    z.object({
      page,
      limit,
      search,
      clientId: objectId.optional(),
      status: z.enum(PROJECT_STATUSES).optional(),
      priority: priority.optional(),
    }).strict(),
    async (input) => ({
      message: "Projects retrieved.",
      data: await listProjects(userId, input),
    }),
  );

  register(
    server,
    "get_project_details",
    "Get a project owned by the authenticated user and its first page of associated tasks.",
    z.object({ projectId: objectId }).strict(),
    async ({ projectId }) => {
      const { project } = await getProject(userId, projectId);
      const taskResult = await listTasks(userId, { projectId, page: 1, limit: 100 });
      return {
        message: "Project details retrieved.",
        data: { project, tasks: taskResult.tasks, taskPagination: taskResult.pagination },
      };
    },
  );

  register(
    server,
    "update_project",
    "Update a project owned by the authenticated user; any new client must also be owned by that user.",
    z.object({
      projectId: objectId,
      clientId: objectId.optional(),
      ...Object.fromEntries(
        Object.entries(projectFields).map(([field, schema]) => [field, schema.optional()]),
      ),
    }).strict().refine(
      ({ projectId, ...changes }) => Object.keys(changes).length > 0,
      "At least one project field must be provided",
    ),
    async ({ projectId, ...changes }) => ({
      message: "Project updated.",
      data: await updateProject(userId, projectId, changes, { source: "mcp" }),
    }),
  );

  register(
    server,
    "create_task",
    "Create a task under a project owned by the authenticated user.",
    z.object({ projectId: objectId, ...taskFields }).strict(),
    async (input) => ({
      message: "Task created.",
      data: await createTask(userId, input, { source: "mcp" }),
    }),
  );

  register(
    server,
    "list_tasks",
    "List the authenticated user's tasks with pagination and supported filters.",
    z.object({
      page,
      limit,
      projectId: objectId.optional(),
      status: z.enum(TASK_STATUSES).optional(),
      priority: priority.optional(),
      search,
    }).strict(),
    async (input) => ({
      message: "Tasks retrieved.",
      data: await listTasks(userId, input),
    }),
  );

  register(
    server,
    "update_task",
    "Update a task owned by the authenticated user; any new project must also be owned by that user.",
    z.object({
      taskId: objectId,
      projectId: objectId.optional(),
      ...Object.fromEntries(Object.entries(taskFields).map(([field, schema]) => [field, schema.optional()])),
    }).strict().refine(
      ({ taskId, ...changes }) => Object.keys(changes).length > 0,
      "At least one task field must be provided",
    ),
    async ({ taskId, ...changes }) => ({
      message: "Task updated.",
      data: await updateTask(userId, taskId, changes, { source: "mcp" }),
    }),
  );

  register(
    server,
    "assign_task",
    "Assign a task owned by the authenticated user to a team member.",
    z.object({
      taskId: objectId,
      assignedMember: z.string().trim().min(1).max(120),
    }).strict(),
    async ({ taskId, assignedMember }) => ({
      message: "Task assignment updated.",
      data: await updateTask(userId, taskId, { assignedMember }, { source: "mcp" }),
    }),
  );

  register(
    server,
    "get_dashboard_summary",
    "Get the authenticated user's dashboard summary.",
    z.object({}).strict(),
    async () => ({
      message: "Dashboard summary retrieved.",
      data: await getDashboardSummary(userId),
    }),
  );
}
