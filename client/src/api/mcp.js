import { API_BASE_URL } from "./http.js";

const configuredEndpoint = import.meta.env.VITE_MCP_ENDPOINT?.trim();

export function getMcpEndpoint() {
  if (configuredEndpoint) {
    return new URL(configuredEndpoint, window.location.origin).toString();
  }
  if (/^https?:\/\//i.test(API_BASE_URL)) {
    return new URL("/mcp", API_BASE_URL).toString();
  }
  return new URL("/mcp", window.location.origin).toString();
}
