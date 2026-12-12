import { createHash, randomBytes } from "node:crypto";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

export function createMcpToken() {
  const token = `cf_live_${randomBytes(32).toString("base64url")}`;
  return {
    token,
    hash: hashMcpToken(token),
    prefix: token.slice(0, 16),
  };
}

export function hashMcpToken(token) {
  return createHash("sha256").update(token).digest("hex");
}

export function signAccessToken(user) {
  return jwt.sign(
    { sub: user.id || user._id.toString(), email: user.email },
    env.jwtSecret,
    { expiresIn: "7d", algorithm: "HS256" },
  );
}

export function verifyAccessToken(token) {
  return jwt.verify(token, env.jwtSecret, { algorithms: ["HS256"] });
}
