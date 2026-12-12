import mongoose from "mongoose";
import { env } from "./env.js";
import { redact } from "../utils/redact.js";
import "../models/register.js";

export async function connectDb() {
  mongoose.set("strictQuery", true);
  try {
    await mongoose.connect(env.mongodbUri, {
      serverSelectionTimeoutMS: 10000,
    });
  } catch (error) {
    const failure = new Error(redact(error.message));
    failure.cause = error;
    throw failure;
  }
}

export function mongoStatus() {
  const connected = mongoose.connection.readyState === 1;
  return {
    ok: connected,
    mongo: connected ? "connected" : "disconnected",
  };
}
