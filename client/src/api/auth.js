import { api } from "./http.js";

export async function login(credentials) {
  return (await api.post("/auth/login", credentials)).data;
}

export async function register(details) {
  return (await api.post("/auth/register", details)).data;
}

export async function me() {
  return (await api.get("/auth/me")).data;
}

export async function rotateMcpToken() {
  return (await api.post("/auth/mcp-token")).data;
}
