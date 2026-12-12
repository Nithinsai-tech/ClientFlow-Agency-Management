import { api } from "./http.js";

export async function listTasks(params = {}) {
  return (await api.get("/tasks", { params })).data;
}

export async function getTask(taskId) {
  return (await api.get(`/tasks/${taskId}`)).data;
}

export async function createTask(input) {
  return (await api.post("/tasks", input)).data;
}

export async function updateTask(taskId, input) {
  return (await api.patch(`/tasks/${taskId}`, input)).data;
}

export async function deleteTask(taskId) {
  return (await api.delete(`/tasks/${taskId}`)).data;
}
