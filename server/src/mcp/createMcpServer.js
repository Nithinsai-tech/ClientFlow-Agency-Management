import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { registerTools } from "./registerTools.js";

export function createMcpServer(userId) {
  const server = new McpServer({
    name: "clientflow",
    version: "1.0.0",
  });
  registerTools(server, userId);
  return server;
}
