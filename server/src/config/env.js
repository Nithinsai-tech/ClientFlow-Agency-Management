import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

const configDir = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(configDir, "../../.env") });

const PLACEHOLDER_SECRET = "replace-with-a-random-string-at-least-32-characters";

function required(name) {
  const value = process.env[name];
  if (!value || !value.trim()) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value.trim();
}

function loadEnv() {
  const mongodbUri = required("MONGODB_URI");
  const jwtSecret = required("JWT_SECRET");
  const clientOrigin = required("CLIENT_ORIGIN");
  const port = Number(process.env.PORT || 4000);

  if (!/^mongodb(\+srv)?:\/\//.test(mongodbUri)) {
    throw new Error("MONGODB_URI must be a mongodb or mongodb+srv connection string");
  }

  if (jwtSecret.length < 32) {
    throw new Error("JWT_SECRET must be at least 32 characters");
  }

  if (jwtSecret === PLACEHOLDER_SECRET) {
    throw new Error("JWT_SECRET is still the example placeholder");
  }

  let origin;
  try {
    origin = new URL(clientOrigin);
  } catch {
    throw new Error("CLIENT_ORIGIN must be a valid URL");
  }

  if (origin.protocol !== "http:" && origin.protocol !== "https:") {
    throw new Error("CLIENT_ORIGIN must use http or https");
  }

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT must be an integer between 1 and 65535");
  }

  return {
    mongodbUri,
    jwtSecret,
    clientOrigin: origin.origin,
    port,
    nodeEnv: process.env.NODE_ENV || "development",
  };
}

export const env = loadEnv();
