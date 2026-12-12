import { api } from "./http.js";

export async function listActivity(params = {}) {
  return (await api.get("/activity", { params })).data;
}
