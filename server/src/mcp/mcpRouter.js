import express from "express";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { User } from "../models/User.js";
import { hashMcpToken } from "../utils/tokens.js";
import { redact } from "../utils/redact.js";
import { createMcpServer } from "./createMcpServer.js";

const router = express.Router();
const unauthorized = { error: "Authentication required", code: "AUTH_ERROR" };

function sendJsonRpcError(res, status, code, message) {
  res.status(status).json({
    jsonrpc: "2.0",
    error: { code, message },
    id: null,
  });
}

async function authenticateMcpRequest(req, res, next) {
  const authorization = req.get("authorization");
  const match = typeof authorization === "string"
    ? authorization.match(/^\s*Bearer\s+([^\s]+)\s*$/i)
    : null;
  if (!match) {
    res.status(401).json(unauthorized);
    return;
  }

  try {
    const user = await User.findOne({ mcpTokenHash: hashMcpToken(match[1]) }).select("_id").lean();
    if (!user) {
      res.status(401).json(unauthorized);
      return;
    }
    req.mcpUserId = user._id.toString();
    next();
  } catch (error) {
    next(error);
  }
}

async function handleMcpRequest(req, res) {
  let server;
  let closePromise;
  const closeServer = () => {
    if (!server) return Promise.resolve();
    if (!closePromise) {
      closePromise = server.close().catch((error) => {
        console.error(redact(error?.stack || error?.message || "MCP server shutdown failed"));
      });
    }
    return closePromise;
  };

  try {
    server = createMcpServer(req.mcpUserId);
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });
    res.once("close", closeServer);
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch (error) {
    console.error(redact(error?.stack || error?.message || "MCP request handling failed"));
    if (!res.headersSent && !res.destroyed) {
      sendJsonRpcError(res, 500, -32603, "Internal server error");
    }
    void closeServer();
  }
}

function handleJsonBodyError(error, req, res, next) {
  if (!error) {
    next();
    return;
  }
  if (error.type === "entity.parse.failed") {
    sendJsonRpcError(res, 400, -32700, "Malformed JSON request");
    return;
  }
  if (error.status === 413) {
    sendJsonRpcError(res, 413, -32000, "Request body is too large");
    return;
  }
  next(error);
}

router.use(authenticateMcpRequest);
router.post("/", express.json({ limit: "1mb" }), handleMcpRequest, handleJsonBodyError);
router.get("/", handleMcpRequest);
router.delete("/", handleMcpRequest);

export default router;
