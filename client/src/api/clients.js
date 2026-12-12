import { api } from "./http.js";

export async function listClients(params = {}) {
  return (await api.get("/clients", { params })).data;
}

export async function getClient(clientId) {
  return (await api.get(`/clients/${clientId}`)).data;
}

export async function createClient(input) {
  return (await api.post("/clients", input)).data;
}

export async function updateClient(clientId, input) {
  return (await api.patch(`/clients/${clientId}`, input)).data;
}

export async function deleteClient(clientId, force = false) {
  return (await api.delete(`/clients/${clientId}`, { params: force ? { force: true } : {} })).data;
}
