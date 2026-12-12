import { validationResult } from "express-validator";
import { ValidationError } from "../utils/errors.js";

export function handleValidation(req, res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) {
    next();
    return;
  }

  const fields = result.array().map((issue) => ({
    path: issue.path,
    message: issue.msg,
  }));
  next(new ValidationError("Validation failed", fields));
}
