process.env.NODE_ENV = "test";

const { randomBytes } = await import("node:crypto");
const mongoose = (await import("mongoose")).default;
const { createApp } = await import("../src/app.js");
const { connectDb } = await import("../src/config/db.js");
const { ActivityLog } = await import("../src/models/ActivityLog.js");
const { Client } = await import("../src/models/Client.js");
const { Project } = await import("../src/models/Project.js");
const { Task } = await import("../src/models/Task.js");
const { User } = await import("../src/models/User.js");
const { signAccessToken } = await import("../src/utils/tokens.js");
const { redact } = await import("../src/utils/redact.js");

const results = [];

function check(name, condition) {
  results.push({ name, passed: Boolean(condition) });
  console.log(`${condition ? "PASS" : "FAIL"} ${name}`);
}

async function request(baseUrl, path, { method = "GET", token, body } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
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

async function expectRequiredId(response, path) {
  const id = path(response.payload);
  if (!id) throw new Error(`Test prerequisite failed: ${response.status}`);
  return id;
}

async function main() {
  await connectDb();
  const ownerIds = [];
  let server;
  let app;
  let baseUrl;
  let ownerOne;
  let ownerTwo;
  let tokenOne;
  let tokenTwo;

  try {
    const suffix = randomBytes(8).toString("hex");
    ownerOne = await User.create({
      name: "Phase Two Owner One",
      email: `phase2-one-${suffix}@clientflow.test`,
      passwordHash: "phase2-test-hash",
    });
    ownerIds.push(ownerOne._id);
    ownerTwo = await User.create({
      name: "Phase Two Owner Two",
      email: `phase2-two-${suffix}@clientflow.test`,
      passwordHash: "phase2-test-hash",
    });
    ownerIds.push(ownerTwo._id);
    tokenOne = signAccessToken(ownerOne);
    tokenTwo = signAccessToken(ownerTwo);

    app = createApp();
    server = app.listen(0);
    baseUrl = `http://127.0.0.1:${server.address().port}`;

    const clientOneResponse = await request(baseUrl, "/api/clients", {
      method: "POST",
      token: tokenOne,
      body: { name: "Agency Client One", companyName: "Northwind" },
    });
    check("client create returns 201", clientOneResponse.status === 201);
    const clientOneId = await expectRequiredId(clientOneResponse, (payload) => payload?.client?._id);
    const ownClientRead = await request(baseUrl, `/api/clients/${clientOneId}`, { token: tokenOne });
    check("owner can read own client", ownClientRead.status === 200 && ownClientRead.payload.client.name === "Agency Client One");

    const clientTwoResponse = await request(baseUrl, "/api/clients", {
      method: "POST",
      token: tokenTwo,
      body: { name: "Agency Client Two" },
    });
    check("second user's client create returns 201", clientTwoResponse.status === 201);
    const clientTwoId = await expectRequiredId(clientTwoResponse, (payload) => payload?.client?._id);
    const projectTwoResponse = await request(baseUrl, "/api/projects", {
      method: "POST",
      token: tokenTwo,
      body: { clientId: clientTwoId, name: "Owner Two Project" },
    });
    check("second user can create a project under own client", projectTwoResponse.status === 201);
    const projectTwoId = await expectRequiredId(projectTwoResponse, (payload) => payload?.project?._id);

    const isolatedClients = await request(baseUrl, "/api/clients?limit=100", { token: tokenOne });
    check("client list is isolated by user", isolatedClients.status === 200 && isolatedClients.payload.pagination.total === 1);
    const foreignClient = await request(baseUrl, `/api/clients/${clientOneId}`, { token: tokenTwo });
    check("cross-user client read is rejected", foreignClient.status === 404);
    const foreignClientUpdate = await request(baseUrl, `/api/clients/${clientOneId}`, {
      method: "PATCH",
      token: tokenTwo,
      body: { name: "Unauthorized Change" },
    });
    check("cross-user client update is rejected", foreignClientUpdate.status === 404);
    const foreignClientDelete = await request(baseUrl, `/api/clients/${clientOneId}?force=true`, {
      method: "DELETE",
      token: tokenTwo,
    });
    check("cross-user client deletion is rejected", foreignClientDelete.status === 404);
    const invalidObjectId = await request(baseUrl, "/api/clients/not-an-object-id", { token: tokenOne });
    check("malformed MongoDB ObjectId is rejected", invalidObjectId.status === 400);

    const updateClient = await request(baseUrl, `/api/clients/${clientOneId}`, {
      method: "PATCH",
      token: tokenOne,
      body: { companyName: "Northwind Updated" },
    });
    check("client update persists allowed fields", updateClient.status === 200 && updateClient.payload.client.companyName === "Northwind Updated");

    const wrongClientProject = await request(baseUrl, "/api/projects", {
      method: "POST",
      token: tokenOne,
      body: { clientId: clientTwoId, name: "Foreign Client Project" },
    });
    check("project creation rejects another user's client", wrongClientProject.status === 404);

    const projectResponse = await request(baseUrl, "/api/projects", {
      method: "POST",
      token: tokenOne,
      body: { clientId: clientOneId, name: "Website Refresh", status: "planning" },
    });
    check("project create returns 201", projectResponse.status === 201);
    const projectId = await expectRequiredId(projectResponse, (payload) => payload?.project?._id);
    const ownProjectRead = await request(baseUrl, `/api/projects/${projectId}`, { token: tokenOne });
    check("owner can read own project", ownProjectRead.status === 200 && ownProjectRead.payload.project.name === "Website Refresh");

    const foreignProjectRead = await request(baseUrl, `/api/projects/${projectId}`, { token: tokenTwo });
    check("cross-user project read is rejected", foreignProjectRead.status === 404);
    const foreignProjectUpdate = await request(baseUrl, `/api/projects/${projectId}`, {
      method: "PATCH",
      token: tokenTwo,
      body: { name: "Unauthorized Project Change" },
    });
    check("cross-user project update is rejected", foreignProjectUpdate.status === 404);
    const foreignProjectDelete = await request(baseUrl, `/api/projects/${projectId}?force=true`, {
      method: "DELETE",
      token: tokenTwo,
    });
    check("cross-user project deletion is rejected", foreignProjectDelete.status === 404);
    const projectUpdate = await request(baseUrl, `/api/projects/${projectId}`, {
      method: "PATCH",
      token: tokenOne,
      body: { status: "active", priority: "high" },
    });
    check("project update persists status and priority", projectUpdate.status === 200 && projectUpdate.payload.project.status === "active");
    const foreignClientMove = await request(baseUrl, `/api/projects/${projectId}`, {
      method: "PATCH",
      token: tokenOne,
      body: { clientId: clientTwoId },
    });
    check("project cannot be reassigned to another user's client", foreignClientMove.status === 404);
    const filteredProjects = await request(baseUrl, "/api/projects?status=active&limit=1", { token: tokenOne });
    check("project list supports filters and pagination", filteredProjects.status === 200 && filteredProjects.payload.pagination.total === 1 && filteredProjects.payload.projects.length === 1);

    const wrongProjectTask = await request(baseUrl, "/api/tasks", {
      method: "POST",
      token: tokenOne,
      body: { projectId: projectTwoId, title: "Foreign Project Task" },
    });
    check("task creation rejects another user's project", wrongProjectTask.status === 404);

    const taskResponse = await request(baseUrl, "/api/tasks", {
      method: "POST",
      token: tokenOne,
      body: { projectId, title: "Build landing page", status: "todo" },
    });
    check("task create returns 201", taskResponse.status === 201);
    const taskId = await expectRequiredId(taskResponse, (payload) => payload?.task?._id);
    const ownTaskRead = await request(baseUrl, `/api/tasks/${taskId}`, { token: tokenOne });
    check("owner can read own task", ownTaskRead.status === 200 && ownTaskRead.payload.task.title === "Build landing page");

    const foreignTaskRead = await request(baseUrl, `/api/tasks/${taskId}`, { token: tokenTwo });
    check("cross-user task read is rejected", foreignTaskRead.status === 404);
    const foreignTaskUpdate = await request(baseUrl, `/api/tasks/${taskId}`, {
      method: "PATCH",
      token: tokenTwo,
      body: { title: "Unauthorized Task Change" },
    });
    check("cross-user task update is rejected", foreignTaskUpdate.status === 404);
    const foreignTaskDelete = await request(baseUrl, `/api/tasks/${taskId}`, {
      method: "DELETE",
      token: tokenTwo,
    });
    check("cross-user task deletion is rejected", foreignTaskDelete.status === 404);
    const taskUpdate = await request(baseUrl, `/api/tasks/${taskId}`, {
      method: "PATCH",
      token: tokenOne,
      body: { assignedMember: "Alex", status: "in_progress" },
    });
    check("task update persists assignment and status", taskUpdate.status === 200 && taskUpdate.payload.task.assignedMember === "Alex" && taskUpdate.payload.task.status === "in_progress");
    const foreignProjectMove = await request(baseUrl, `/api/tasks/${taskId}`, {
      method: "PATCH",
      token: tokenOne,
      body: { projectId: projectTwoId },
    });
    check("task cannot be moved to another user's project", foreignProjectMove.status === 404);
    const filteredTasks = await request(baseUrl, `/api/tasks?projectId=${projectId}&status=in_progress&limit=1`, { token: tokenOne });
    check("task list supports parent and status filters", filteredTasks.status === 200 && filteredTasks.payload.pagination.total === 1);

    const projectGuard = await request(baseUrl, `/api/projects/${projectId}`, {
      method: "DELETE",
      token: tokenOne,
    });
    check("project deletion is guarded while tasks exist", projectGuard.status === 409);
    const clientGuard = await request(baseUrl, `/api/clients/${clientOneId}`, {
      method: "DELETE",
      token: tokenOne,
    });
    check("client deletion is guarded while projects exist", clientGuard.status === 409);

    const deleteTaskResponse = await request(baseUrl, `/api/tasks/${taskId}`, {
      method: "DELETE",
      token: tokenOne,
    });
    check("task delete succeeds", deleteTaskResponse.status === 200 && deleteTaskResponse.payload.deleted === true);
    const missingTask = await request(baseUrl, `/api/tasks/${taskId}`, { token: tokenOne });
    check("deleted task is no longer readable", missingTask.status === 404);

    const clientActivity = await request(baseUrl, "/api/activity?entityType=client&type=client_created", { token: tokenOne });
    check("activity API filters by entity and type", clientActivity.status === 200 && clientActivity.payload.activities.length === 1 && clientActivity.payload.activities[0].source === "dashboard");
    const taskActivity = await request(baseUrl, "/api/activity?entityType=task&limit=100", { token: tokenOne });
    check("task mutations are recorded as dashboard activity", taskActivity.status === 200 && taskActivity.payload.activities.some((activity) => activity.type === "task_assigned" && activity.source === "dashboard"));
    const ownerActivities = await ActivityLog.find({ userId: ownerOne._id }).lean();
    const activityTypes = new Set(ownerActivities.map((activity) => activity.type));
    check(
      "successful client and project mutations are logged",
      activityTypes.has("client_created") &&
        activityTypes.has("client_updated") &&
        activityTypes.has("project_created") &&
        activityTypes.has("status_changed") &&
        ownerActivities.every((activity) => activity.source === "dashboard"),
    );

    const [actualClients, actualProjects, actualTasks] = await Promise.all([
      Client.countDocuments({ userId: ownerOne._id }),
      Project.countDocuments({ userId: ownerOne._id }),
      Task.countDocuments({ userId: ownerOne._id }),
    ]);
    const dashboard = await request(baseUrl, "/api/dashboard/summary", { token: tokenOne });
    check(
      "dashboard counts match stored records",
      dashboard.status === 200 &&
        dashboard.payload.summary.clients.total === actualClients &&
        dashboard.payload.summary.projects.total === actualProjects &&
        dashboard.payload.summary.tasks.total === actualTasks,
    );
    const secondDashboard = await request(baseUrl, "/api/dashboard/summary", { token: tokenTwo });
    check(
      "dashboard summary is isolated by user",
      secondDashboard.status === 200 &&
        secondDashboard.payload.summary.clients.total === 1 &&
        secondDashboard.payload.summary.projects.total === 1 &&
        secondDashboard.payload.summary.tasks.total === 0,
    );

    const beforeRollbackClients = await Client.countDocuments({ userId: ownerOne._id });
    const originalActivityCreate = ActivityLog.create;
    ActivityLog.create = async () => {
      throw new Error("Injected activity write failure");
    };
    let failedCreate;
    const originalConsoleError = console.error;
    console.error = () => {};
    try {
      failedCreate = await request(baseUrl, "/api/clients", {
        method: "POST",
        token: tokenOne,
        body: { name: "Must Roll Back" },
      });
    } finally {
      console.error = originalConsoleError;
      ActivityLog.create = originalActivityCreate;
    }
    const afterRollbackClients = await Client.countDocuments({ userId: ownerOne._id });
    check("client mutation rolls back when activity write fails", failedCreate.status === 500 && afterRollbackClients === beforeRollbackClients);

    const cascadeProjectResponse = await request(baseUrl, "/api/projects", {
      method: "POST",
      token: tokenOne,
      body: { clientId: clientOneId, name: "Cascade Rollback Project" },
    });
    const cascadeProjectId = await expectRequiredId(cascadeProjectResponse, (payload) => payload?.project?._id);
    const cascadeTaskResponse = await request(baseUrl, "/api/tasks", {
      method: "POST",
      token: tokenOne,
      body: { projectId: cascadeProjectId, title: "Cascade Rollback Task" },
    });
    const cascadeTaskId = await expectRequiredId(cascadeTaskResponse, (payload) => payload?.task?._id);

    const originalCascadeActivityCreate = ActivityLog.create;
    ActivityLog.create = async () => {
      throw new Error("Injected cascade activity write failure");
    };
    let failedProjectCascade;
    const originalCascadeConsoleError = console.error;
    console.error = () => {};
    try {
      failedProjectCascade = await request(baseUrl, `/api/projects/${cascadeProjectId}?force=true`, {
        method: "DELETE",
        token: tokenOne,
      });
    } finally {
      console.error = originalCascadeConsoleError;
      ActivityLog.create = originalCascadeActivityCreate;
    }
    const projectCascadeRolledBack =
      Boolean(await Project.exists({ _id: cascadeProjectId, userId: ownerOne._id })) &&
      Boolean(await Task.exists({ _id: cascadeTaskId, userId: ownerOne._id }));
    check("project cascade rolls back when activity write fails", failedProjectCascade.status === 500 && projectCascadeRolledBack);

    const projectCascade = await request(baseUrl, `/api/projects/${cascadeProjectId}?force=true`, {
      method: "DELETE",
      token: tokenOne,
    });
    check("force project deletion cascades tasks", projectCascade.status === 200 && projectCascade.payload.cascaded.tasks === 1);
    const projectCascadeLogs = await ActivityLog.find({
      userId: ownerOne._id,
      entityId: { $in: [cascadeProjectId, cascadeTaskId] },
      type: { $in: ["project_deleted", "task_deleted"] },
      source: "dashboard",
    }).lean();
    check("project cascade records task and project activity", projectCascadeLogs.length === 2);

    const clientCascadeProjects = [];
    const clientCascadeTasks = [];
    for (const name of ["Cascade One", "Cascade Two"]) {
      const createdProject = await request(baseUrl, "/api/projects", {
        method: "POST",
        token: tokenOne,
        body: { clientId: clientOneId, name },
      });
      const createdProjectId = await expectRequiredId(createdProject, (payload) => payload?.project?._id);
      clientCascadeProjects.push(createdProjectId);
      const createdTask = await request(baseUrl, "/api/tasks", {
        method: "POST",
        token: tokenOne,
        body: { projectId: createdProjectId, title: `${name} Task` },
      });
      clientCascadeTasks.push(await expectRequiredId(createdTask, (payload) => payload?.task?._id));
    }

    const originalClientCascadeCreate = ActivityLog.create;
    ActivityLog.create = async () => {
      throw new Error("Injected client cascade activity write failure");
    };
    let failedClientCascade;
    const originalClientCascadeConsoleError = console.error;
    console.error = () => {};
    try {
      failedClientCascade = await request(baseUrl, `/api/clients/${clientOneId}?force=true`, {
        method: "DELETE",
        token: tokenOne,
      });
    } finally {
      console.error = originalClientCascadeConsoleError;
      ActivityLog.create = originalClientCascadeCreate;
    }
    const clientCascadeRolledBack =
      Boolean(await Client.exists({ _id: clientOneId, userId: ownerOne._id })) &&
      (await Project.countDocuments({ _id: { $in: clientCascadeProjects }, userId: ownerOne._id })) === 2 &&
      (await Task.countDocuments({ _id: { $in: clientCascadeTasks }, userId: ownerOne._id })) === 2;
    check("client cascade rolls back when activity write fails", failedClientCascade.status === 500 && clientCascadeRolledBack);

    const clientCascade = await request(baseUrl, `/api/clients/${clientOneId}?force=true`, {
      method: "DELETE",
      token: tokenOne,
    });
    check(
      "force client deletion cascades projects and tasks",
      clientCascade.status === 200 &&
        clientCascade.payload.cascaded.projects === 3 &&
        clientCascade.payload.cascaded.tasks === 2,
    );
    const clientCascadeLogs = await ActivityLog.find({
      userId: ownerOne._id,
      entityId: { $in: [clientOneId, projectId, ...clientCascadeProjects, ...clientCascadeTasks] },
      type: { $in: ["client_deleted", "project_deleted", "task_deleted"] },
      source: "dashboard",
    }).lean();
    check("client cascade logs all deleted entities", clientCascadeLogs.length === 6);

    const secondUserProjectDelete = await request(baseUrl, `/api/projects/${projectTwoId}`, {
      method: "DELETE",
      token: tokenTwo,
    });
    check("owner can delete own project without tasks", secondUserProjectDelete.status === 200);
    const simpleClientDelete = await request(baseUrl, `/api/clients/${clientTwoId}`, {
      method: "DELETE",
      token: tokenTwo,
    });
    check("client without children deletes normally", simpleClientDelete.status === 200);
  } finally {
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
        "Phase 2 test users and records are removed during cleanup",
        remainingUsers + remainingClients + remainingProjects + remainingTasks + remainingActivity === 0,
      );
    }
    await mongoose.disconnect();
  }

  const failed = results.filter((result) => !result.passed);
  console.log(`${results.length - failed.length}/${results.length} checks passed`);
  if (failed.length) process.exitCode = 1;
}

main().catch((error) => {
  console.error(redact(error.stack || error.message));
  mongoose.disconnect().finally(() => process.exit(1));
});
