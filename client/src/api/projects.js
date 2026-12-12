import { api } from "./http.js";

export async function listProjects(params = {}) {
  return (await api.get("/projects", { params })).data;
}

export async function getProject(projectId) {
  return (await api.get(`/projects/${projectId}`)).data;
}

export async function createProject(input) {
  return (await api.post("/projects", input)).data;
}

export async function updateProject(projectId, input) {
  return (await api.patch(`/projects/${projectId}`, input)).data;
}

export async function deleteProject(projectId, force = false) {
  return (await api.delete(`/projects/${projectId}`, { params: force ? { force: true } : {} })).data;
}
