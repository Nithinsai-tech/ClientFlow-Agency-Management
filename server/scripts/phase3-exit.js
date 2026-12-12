process.env.NODE_ENV = "test";

const { randomBytes } = await import("node:crypto");
const mongoose = (await import("mongoose")).default;
const { Client: McpClient } = await import("@modelcontextprotocol/sdk/client/index.js");
const { StreamableHTTPClientTransport } = await import("@modelcontextprotocol/sdk/client/streamableHttp.js");
const { createApp } = await import("../src/app.js");
const { connectDb } = await import("../src/config/db.js");
const { ActivityLog } = await import("../src/models/ActivityLog.js");
const { Client } = await import("../src/models/Client.js");
const { Project } = await import("../src/models/Project.js");
const { Task } = await import("../src/models/Task.js");
const { User } = await import("../src/models/User.js");
const { rotateMcpToken } = await import("../src/services/authService.js");
const { createMcpToken } = await import("../src/utils/tokens.js");
const { redact } = await import("../src/utils/redact.js");

const results = [];

function check(name, condition) {
  results.push({ name, passed: Boolean(condition) });
  console.log(`${condition ? "PASS" : "FAIL"} ${name}`);
}

async function request(baseUrl, path, { method = "GET", token, body, rawBody, headers = {} } = {}) {
  const requestHeaders = { ...headers };
  if (token) requestHeaders.Authorization = `Bearer ${token}`;
  if (body !== undefined || rawBody !== undefined) {
    requestHeaders["Content-Type"] = "application/json";
  }
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: requestHeaders,
    body: rawBody ?? (body === undefined ? undefined : JSON.stringify(body)),
  });
  const text = await response.text();
  let payload = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = { raw: "[unparsed]" };
    }
  }
  return { status: response.status, payload };
}

function toolData(result, name) {
  if (result.isError) {
    const message = result.content?.find((item) => item.type === "text")?.text || "unknown tool error";
    throw new Error(`${name} prerequisite failed: ${message}`);
  }
  if (!result.structuredContent?.success || !Object.hasOwn(result.structuredContent, "data")) {
    throw new Error(`${name} returned no structured success data`);
  }
  return result.structuredContent.data;
}

async function connectMcpClient(baseUrl, token) {
  const transport = new StreamableHTTPClientTransport(new URL(`${baseUrl}/mcp`), {
    requestInit: { headers: { Authorization: `Bearer ${token}` } },
  });
  const client = new McpClient({ name: "clientflow-phase3-test", version: "1.0.0" });
  await client.connect(transport);
  return client;
}

async function main() {
  const ownerIds = [];
  const mcpClients = [];
  let connected = false;
  let server;
  let baseUrl;

  try {
    check("integration script sets NODE_ENV=test", process.env.NODE_ENV === "test");
    await connectDb();
    connected = true;
    check("MongoDB is connected for Phase 3 integration tests", mongoose.connection.readyState === 1);

    const suffix = randomBytes(8).toString("hex");
    const tokenOne = createMcpToken();
    const ownerOne = await User.create({
      name: "Phase Three Owner One",
      email: `phase3-one-${suffix}@clientflow.test`,
      passwordHash: "phase3-test-hash",
      mcpTokenHash: tokenOne.hash,
      mcpTokenPrefix: tokenOne.prefix,
      mcpTokenCreatedAt: new Date(),
    });
    ownerIds.push(ownerOne._id);

    const tokenTwo = createMcpToken();
    const ownerTwo = await User.create({
      name: "Phase Three Owner Two",
      email: `phase3-two-${suffix}@clientflow.test`,
      passwordHash: "phase3-test-hash",
      mcpTokenHash: tokenTwo.hash,
      mcpTokenPrefix: tokenTwo.prefix,
      mcpTokenCreatedAt: new Date(),
    });
    ownerIds.push(ownerTwo._id);

    server = createApp().listen(0);
    await new Promise((resolve, reject) => {
      server.once("listening", resolve);
      server.once("error", reject);
    });
    baseUrl = `http://127.0.0.1:${server.address().port}`;

    const missingToken = await request(baseUrl, "/mcp", {
      method: "POST",
      rawBody: "{",
    });
    check("missing bearer token returns 401 before JSON parsing", missingToken.status === 401);
    const invalidToken = await request(baseUrl, "/mcp", {
      method: "POST",
      token: "not-a-valid-mcp-token",
      body: { jsonrpc: "2.0", id: 1, method: "initialize", params: {} },
    });
    check("invalid bearer token returns 401", invalidToken.status === 401);

    const mcpClient = await connectMcpClient(baseUrl, tokenOne.token);
    mcpClients.push(mcpClient);
    check(
      "MCP server initializes successfully over Streamable HTTP",
      mcpClient.getServerVersion()?.name === "clientflow",
    );
    const mcpClientTwo = await connectMcpClient(baseUrl, tokenTwo.token);
    mcpClients.push(mcpClientTwo);

    const expectedTools = [
      "create_client",
      "list_clients",
      "update_client",
      "create_project",
      "list_projects",
      "get_project_details",
      "update_project",
      "create_task",
      "list_tasks",
      "update_task",
      "assign_task",
      "get_dashboard_summary",
    ];
    const listedTools = await mcpClient.listTools();
    const toolNames = listedTools.tools.map((tool) => tool.name);
    check("tools/list returns exactly 12 tools", toolNames.length === 12);
    check(
      "tools/list includes all required names and no extras",
      expectedTools.every((name) => toolNames.includes(name)) &&
        new Set(toolNames).size === expectedTools.length,
    );

    const createdClientResponse = await mcpClient.callTool({
      name: "create_client",
      arguments: {
        name: "Phase Three Client",
        companyName: "Phase Three Agency",
        email: `phase3-client-${suffix}@clientflow.test`,
      },
    });
    check("create_client tool succeeds", !createdClientResponse.isError);
    const createdClient = toolData(createdClientResponse, "create_client").client;
    const clientId = createdClient._id;
    check(
      "create_client persists its record in MongoDB",
      Boolean(await Client.exists({ _id: clientId, userId: ownerOne._id })),
    );
    const createClientActivity = await ActivityLog.findOne({
      userId: ownerOne._id,
      entityType: "client",
      entityId: clientId,
      type: "client_created",
    }).lean();
    check(
      "create_client records an MCP activity for the authenticated owner",
      Boolean(createClientActivity && String(createClientActivity.userId) === String(ownerOne._id) &&
        createClientActivity.source === "mcp"),
    );

    const clientTwoResponse = await mcpClientTwo.callTool({
      name: "create_client",
      arguments: { name: "Phase Three Other User Client" },
    });
    const clientTwoId = toolData(clientTwoResponse, "create_client user B").client._id;
    const projectTwoResponse = await mcpClientTwo.callTool({
      name: "create_project",
      arguments: { clientId: clientTwoId, name: "Phase Three Other User Project" },
    });
    const projectTwoId = toolData(projectTwoResponse, "create_project user B").project._id;
    const ownClients = await mcpClient.callTool({
      name: "list_clients",
      arguments: { page: 1, limit: 10, search: "Phase Three Client" },
    });
    const ownClientData = toolData(ownClients, "list_clients");
    check(
      "list_clients returns only the authenticated user's matching clients",
      ownClientData.pagination.total === 1 &&
        ownClientData.clients.length === 1 &&
        String(ownClientData.clients[0]._id) === String(clientId),
    );

    const projectResponse = await mcpClient.callTool({
      name: "create_project",
      arguments: {
        clientId,
        name: "Phase Three Active Project",
        status: "active",
        priority: "high",
      },
    });
    const projectId = toolData(projectResponse, "create_project").project._id;
    check(
      "create_project works with an owned client",
      Boolean(await Project.exists({ _id: projectId, userId: ownerOne._id, clientId })),
    );

    const beforeFailedCreate = await ActivityLog.countDocuments({ userId: ownerOne._id });
    const foreignClientProject = await mcpClient.callTool({
      name: "create_project",
      arguments: { clientId: clientTwoId, name: "Must Not Be Created" },
    });
    check("create_project rejects another user's client", Boolean(foreignClientProject.isError));
    const afterFailedCreate = await ActivityLog.countDocuments({ userId: ownerOne._id });
    check("failed create_project adds no activity record", beforeFailedCreate === afterFailedCreate);

    const secondProjectResponse = await mcpClient.callTool({
      name: "create_project",
      arguments: { clientId, name: "Phase Three Second Project", status: "active" },
    });
    const secondProjectId = toolData(secondProjectResponse, "create_project").project._id;

    const taskResponse = await mcpClient.callTool({
      name: "create_task",
      arguments: { projectId, title: "Phase Three Task One", status: "todo" },
    });
    const taskId = toolData(taskResponse, "create_task").task._id;
    check(
      "create_task works with an owned project",
      Boolean(await Task.exists({ _id: taskId, userId: ownerOne._id, projectId })),
    );

    const activityCountBeforeEmptyUpdates = await ActivityLog.countDocuments({ userId: ownerOne._id });
    const emptyClientUpdate = await mcpClient.callTool({
      name: "update_client",
      arguments: { clientId },
    });
    check("update_client rejects an empty update", Boolean(emptyClientUpdate.isError));
    const emptyProjectUpdate = await mcpClient.callTool({
      name: "update_project",
      arguments: { projectId },
    });
    check("update_project rejects an empty update", Boolean(emptyProjectUpdate.isError));
    const emptyTaskUpdate = await mcpClient.callTool({
      name: "update_task",
      arguments: { taskId },
    });
    check("update_task rejects an empty update", Boolean(emptyTaskUpdate.isError));
    const emptyAssignment = await mcpClient.callTool({
      name: "assign_task",
      arguments: { taskId, assignedMember: " \t " },
    });
    check("assign_task rejects whitespace-only member names", Boolean(emptyAssignment.isError));
    const activityCountAfterEmptyUpdates = await ActivityLog.countDocuments({ userId: ownerOne._id });
    check(
      "empty updates and assignments create no activity records",
      activityCountBeforeEmptyUpdates === activityCountAfterEmptyUpdates,
    );

    const updateTaskResponse = await mcpClient.callTool({
      name: "update_task",
      arguments: { taskId, title: "Phase Three Updated Task", status: "in_progress" },
    });
    check("update_task tool succeeds", !updateTaskResponse.isError);
    const updatedTask = await Task.findOne({ _id: taskId, userId: ownerOne._id }).lean();
    check(
      "update_task persists title and status",
      updatedTask?.title === "Phase Three Updated Task" && updatedTask.status === "in_progress",
    );

    const assignTaskResponse = await mcpClient.callTool({
      name: "assign_task",
      arguments: { taskId, assignedMember: "Phase Three Member" },
    });
    check("assign_task tool succeeds", !assignTaskResponse.isError);
    const assignedTask = await Task.findOne({ _id: taskId, userId: ownerOne._id }).lean();
    check("assign_task persists the assigned member", assignedTask?.assignedMember === "Phase Three Member");

    const secondTaskResponse = await mcpClient.callTool({
      name: "create_task",
      arguments: { projectId, title: "Phase Three Task Two", status: "in_progress" },
    });
    const secondTaskId = toolData(secondTaskResponse, "create_task second task").task._id;

    const projectDetailsResponse = await mcpClient.callTool({
      name: "get_project_details",
      arguments: { projectId },
    });
    const projectDetails = toolData(projectDetailsResponse, "get_project_details");
    check(
      "get_project_details returns the owned project and associated tasks",
      String(projectDetails.project._id) === String(projectId) &&
        projectDetails.tasks.length === 2 &&
        projectDetails.tasks.every((task) => String(task.projectId) === String(projectId)),
    );

    const updateClientResponse = await mcpClient.callTool({
      name: "update_client",
      arguments: { clientId, companyName: "Updated Phase Three Agency" },
    });
    check("update_client tool succeeds", !updateClientResponse.isError);
    const updatedClient = await Client.findOne({ _id: clientId, userId: ownerOne._id }).lean();
    check("update_client persists changes", updatedClient?.companyName === "Updated Phase Three Agency");

    const updateProjectResponse = await mcpClient.callTool({
      name: "update_project",
      arguments: { projectId, description: "Updated by MCP" },
    });
    check("update_project tool succeeds", !updateProjectResponse.isError);
    const updatedProject = await Project.findOne({ _id: projectId, userId: ownerOne._id }).lean();
    check("update_project persists changes", updatedProject?.description === "Updated by MCP");

    const filteredProjects = await mcpClient.callTool({
      name: "list_projects",
      arguments: { status: "active", page: 1, limit: 1 },
    });
    const projectsPageOne = toolData(filteredProjects, "list_projects page one");
    const filteredProjectsPageTwo = await mcpClient.callTool({
      name: "list_projects",
      arguments: { status: "active", page: 2, limit: 1 },
    });
    const projectsPageTwo = toolData(filteredProjectsPageTwo, "list_projects page two");
    check(
      "list_projects applies status filter and pagination",
      projectsPageOne.pagination.total === 2 &&
        projectsPageOne.projects.length === 1 &&
        projectsPageTwo.projects.length === 1 &&
        String(projectsPageOne.projects[0]._id) !== String(projectsPageTwo.projects[0]._id),
    );

    const filteredTasks = await mcpClient.callTool({
      name: "list_tasks",
      arguments: { projectId, status: "in_progress", page: 1, limit: 1 },
    });
    const taskPageOne = toolData(filteredTasks, "list_tasks");
    check(
      "list_tasks applies parent/status filters and pagination",
      taskPageOne.pagination.total === 2 &&
        taskPageOne.tasks.length === 1 &&
        taskPageOne.pagination.pages === 2,
    );

    const summaryResponse = await mcpClient.callTool({
      name: "get_dashboard_summary",
      arguments: {},
    });
    const summary = toolData(summaryResponse, "get_dashboard_summary");
    const [actualClients, actualProjects, actualTasks] = await Promise.all([
      Client.countDocuments({ userId: ownerOne._id }),
      Project.countDocuments({ userId: ownerOne._id }),
      Task.countDocuments({ userId: ownerOne._id }),
    ]);
    check(
      "get_dashboard_summary matches the authenticated user's records",
      summary.clients.total === actualClients &&
        summary.projects.total === actualProjects &&
        summary.tasks.total === actualTasks &&
        actualClients === 1 &&
        actualProjects === 2 &&
        actualTasks === 2,
    );

    const ownerActivities = await ActivityLog.find({ userId: ownerOne._id }).lean();
    check(
      "successful MCP mutations record source=mcp for the correct owner and entities",
      ownerActivities.length === 9 &&
        ownerActivities.every((activity) =>
          activity.source === "mcp" && String(activity.userId) === String(ownerOne._id)) &&
        ownerActivities.some((activity) =>
          activity.type === "client_updated" && String(activity.entityId) === String(clientId)) &&
        ownerActivities.some((activity) =>
          activity.type === "project_updated" && String(activity.entityId) === String(projectId)) &&
        ownerActivities.some((activity) =>
          activity.type === "task_assigned" && String(activity.entityId) === String(taskId)),
    );

    const otherUsersClients = await mcpClientTwo.callTool({
      name: "list_clients",
      arguments: {},
    });
    const otherUserClientData = toolData(otherUsersClients, "list_clients user B");
    check(
      "User B client listing excludes User A's records",
      otherUserClientData.pagination.total === 1 &&
        otherUserClientData.clients.every((client) => String(client._id) === String(clientTwoId)),
    );

    const otherUsersProjects = await mcpClientTwo.callTool({
        name: "list_projects",
        arguments: {},
    });
    const otherUserProjectData = toolData(otherUsersProjects, "list_projects user B");
    const otherUsersTasks = await mcpClientTwo.callTool({
        name: "list_tasks",
        arguments: {},
    });
    const otherUserTaskData = toolData(otherUsersTasks, "list_tasks user B");
    check(
        "User B project and task listings exclude User A's records",
        otherUserProjectData.pagination.total === 1 &&
          otherUserProjectData.projects.every((project) => String(project._id) === String(projectTwoId)) &&
          otherUserTaskData.pagination.total === 0,
    );

    const activityCountBeforeOwnerOneFailures = await ActivityLog.countDocuments({ userId: ownerOne._id });
    const activityCountBeforeOwnerTwoFailures = await ActivityLog.countDocuments({ userId: ownerTwo._id });
    const foreignClientCreate = await mcpClient.callTool({
        name: "create_project",
        arguments: { clientId: clientTwoId, name: "Must Not Be Created" },
    });
    const foreignClientReassignment = await mcpClient.callTool({
        name: "update_project",
        arguments: { projectId, clientId: clientTwoId },
    });
    const foreignProjectReassignment = await mcpClient.callTool({
        name: "update_task",
        arguments: { taskId, projectId: projectTwoId },
    });
    const foreignProjectRead = await mcpClientTwo.callTool({
      name: "get_project_details",
      arguments: { projectId },
    });
    const foreignClientUpdate = await mcpClientTwo.callTool({
      name: "update_client",
      arguments: { clientId, name: "Unauthorized Client Update" },
    });
    const foreignProjectUpdate = await mcpClientTwo.callTool({
      name: "update_project",
      arguments: { projectId, name: "Unauthorized Project Update" },
    });
    const foreignTaskUpdate = await mcpClientTwo.callTool({
      name: "update_task",
      arguments: { taskId, title: "Unauthorized Task Update" },
    });
    check(
      "cross-user create and relationship changes are rejected",
      [foreignClientCreate, foreignClientReassignment, foreignProjectReassignment]
        .every((response) => response.isError),
    );
    check(
      "User B cannot read or modify User A's project, client, or task",
      [foreignProjectRead, foreignClientUpdate, foreignProjectUpdate, foreignTaskUpdate]
        .every((response) => response.isError),
    );

    const invalidInput = await mcpClient.callTool({
      name: "create_client",
      arguments: { name: "Should not persist", userId: ownerTwo._id.toString() },
    });
    check("strict tool schema rejects unrecognized userId input", Boolean(invalidInput.isError));
    const malformedId = await mcpClient.callTool({
      name: "get_project_details",
      arguments: { projectId: "not-an-object-id" },
    });
    check("ObjectId tool inputs reject malformed values", Boolean(malformedId.isError));
    const invalidDate = await mcpClient.callTool({
      name: "create_project",
      arguments: { clientId, name: "Invalid Date Project", startDate: "2025-02-31" },
    });
    check("date tool inputs reject invalid calendar dates", Boolean(invalidDate.isError));

    const [activityCountAfterOwnerOneFailures, activityCountAfterOwnerTwoFailures] = await Promise.all([
      ActivityLog.countDocuments({ userId: ownerOne._id }),
      ActivityLog.countDocuments({ userId: ownerTwo._id }),
    ]);
    check(
      "failed cross-user and invalid mutations create no activity records",
      activityCountBeforeOwnerOneFailures === activityCountAfterOwnerOneFailures &&
        activityCountBeforeOwnerTwoFailures === activityCountAfterOwnerTwoFailures,
    );

    const malformedMcpRequest = await request(baseUrl, "/mcp", {
      method: "POST",
      token: tokenOne.token,
      rawBody: "{",
    });
    check(
      "malformed authenticated MCP JSON returns a safe 400 response",
      malformedMcpRequest.status === 400 &&
        malformedMcpRequest.payload?.error?.message === "Malformed JSON request",
    );

    const getNegotiation = await request(baseUrl, "/mcp", {
      method: "GET",
      token: tokenOne.token,
      headers: { Accept: "application/json" },
    });
    check("authenticated GET follows SDK Streamable HTTP negotiation", getNegotiation.status === 406);
    const deleteResponse = await request(baseUrl, "/mcp", {
      method: "DELETE",
      token: tokenOne.token,
    });
    check("authenticated DELETE is handled by the SDK stateless transport", deleteResponse.status === 200);

    for (const client of mcpClients) await client.close();
    mcpClients.length = 0;
    const rotated = await rotateMcpToken(ownerOne._id);
    const oldTokenResponse = await request(baseUrl, "/mcp", {
      method: "POST",
      token: tokenOne.token,
      body: { jsonrpc: "2.0", id: 1, method: "initialize", params: {} },
    });
    check("rotating an MCP token immediately invalidates the old token", oldTokenResponse.status === 401);

    const rotatedClient = await connectMcpClient(baseUrl, rotated.mcpToken);
    mcpClients.push(rotatedClient);
    check(
      "newly rotated MCP token authenticates successfully",
      rotatedClient.getServerVersion()?.name === "clientflow",
    );
  } finally {
    for (const client of mcpClients) {
      try {
        await client.close();
      } catch (error) {
        console.error(redact(error?.stack || error?.message || "MCP test client cleanup failed"));
      }
    }
    if (server) {
      await new Promise((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
    }
    if (ownerIds.length) {
      const userIdFilter = { userId: { $in: ownerIds } };
      await Promise.all([
        ActivityLog.deleteMany(userIdFilter),
        Task.deleteMany(userIdFilter),
        Project.deleteMany(userIdFilter),
        Client.deleteMany(userIdFilter),
      ]);
      await User.deleteMany({ _id: { $in: ownerIds } });
      const [remainingUsers, remainingClients, remainingProjects, remainingTasks, remainingActivity] =
        await Promise.all([
          User.countDocuments({ _id: { $in: ownerIds } }),
          Client.countDocuments(userIdFilter),
          Project.countDocuments(userIdFilter),
          Task.countDocuments(userIdFilter),
          ActivityLog.countDocuments(userIdFilter),
        ]);
      check(
        "Phase 3 test users and records are removed during cleanup",
        remainingUsers + remainingClients + remainingProjects + remainingTasks + remainingActivity === 0,
      );
    }
    if (connected) await mongoose.disconnect();
  }

  const failed = results.filter((result) => !result.passed);
  console.log(`${results.length - failed.length}/${results.length} checks passed`);
  if (failed.length) process.exitCode = 1;
}

main().catch((error) => {
  console.error(redact(error.stack || error.message));
  mongoose.disconnect().finally(() => process.exit(1));
});
