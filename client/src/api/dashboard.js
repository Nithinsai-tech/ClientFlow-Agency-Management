import { api } from "./http.js";

export async function getDashboardSummary() {
  return (await api.get("/dashboard/summary")).data;
}
