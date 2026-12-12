import mongoose from "mongoose";
import { ValidationError } from "./errors.js";

export function toObjectId(value, path) {
  if (typeof value !== "string" || !mongoose.isObjectIdOrHexString(value)) {
    throw new ValidationError("Validation failed", [
      { path, message: "Must be a valid MongoDB ObjectId" },
    ]);
  }
  return new mongoose.Types.ObjectId(value);
}

export function getPagination(query = {}) {
  const page = Number(query.page ?? 1);
  const limit = Number(query.limit ?? 20);
  if (!Number.isSafeInteger(page) || page < 1 || page > 1_000_000) {
    throw new ValidationError("Validation failed", [
      { path: "page", message: "Page must be an integer between 1 and 1000000" },
    ]);
  }
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
    throw new ValidationError("Validation failed", [
      { path: "limit", message: "Limit must be an integer between 1 and 100" },
    ]);
  }
  return { page, limit, skip: (page - 1) * limit };
}

export function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function pickDefined(source, keys) {
  if (!source || typeof source !== "object" || Array.isArray(source)) {
    throw new ValidationError("Request body must be an object", [
      { path: "body", message: "Request body must be an object" },
    ]);
  }
  return Object.fromEntries(
    keys.filter((key) => Object.hasOwn(source, key)).map((key) => [key, source[key]]),
  );
}

export function toPublicDocument(document) {
  const result = document.toObject();
  delete result.relationVersion;
  return result;
}

export function requireChanges(changes) {
  if (Object.keys(changes).length === 0) {
    throw new ValidationError("At least one field must be provided", [
      { path: "body", message: "At least one field must be provided" },
    ]);
  }
}
