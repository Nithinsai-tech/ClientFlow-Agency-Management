import axios from "axios";
import { getAccessToken } from "../lib/session.js";

const configuredApiBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim();
const productionApiBaseUrl = "https://clientflow-api-w1nk.onrender.com/api";

export const API_BASE_URL = configuredApiBaseUrl
  || (import.meta.env.PROD ? productionApiBaseUrl : "/api");
export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 20000,
  headers: { "Content-Type": "application/json" },
});

api.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const url = error.config?.url || "";
    const isPublicAuthRoute = /\/auth\/(?:login|register)(?:\?|$)/.test(url);
    if (error.response?.status === 401 && !isPublicAuthRoute) {
      window.dispatchEvent(new Event("clientflow:unauthorized"));
    }
    return Promise.reject(error);
  },
);

export function getApiError(error, fallback = "The request could not be completed.") {
  const payload = error?.response?.data;
  const message = payload?.error || payload?.message || error?.message || fallback;
  const fields = Array.isArray(payload?.fields)
    ? payload.fields.map((field) => `${field.path}: ${field.message}`).join("; ")
    : "";
  return fields ? `${message}: ${fields}` : message;
}
