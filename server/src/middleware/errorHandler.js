import { NotFoundError } from "../utils/errors.js";
import { redact } from "../utils/redact.js";

export function notFound(req, res, next) {
  next(new NotFoundError("Route not found"));
}

export function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    next(err);
    return;
  }

  if (err?.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || "value";
    res.status(409).json({
      error: field === "email" ? "An account with this email already exists" : "That value is already in use",
      code: "CONFLICT",
    });
    return;
  }

  const statusCode = err.statusCode || 500;
  const operational = Boolean(err.isOperational) && statusCode < 500;

  if (!operational) {
    console.error(redact(err.stack || err.message || "Unexpected error"));
  }

  res.status(statusCode).json({
    error: operational ? err.message : "Something went wrong",
    code: operational ? err.code || "ERROR" : "INTERNAL_ERROR",
    ...(operational && err.fields ? { fields: err.fields } : {}),
  });
}
