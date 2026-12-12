import { body, param, query } from "express-validator";
import {
  ACTIVITY_ENTITY_TYPES,
  ACTIVITY_TYPES,
  PRIORITIES,
  PROJECT_STATUSES,
  TASK_STATUSES,
} from "../models/businessEnums.js";

const idParam = [
  param("id").isMongoId().withMessage("Must be a valid MongoDB ObjectId"),
];

const pagination = [
  query("page").optional().isInt({ min: 1, max: 1_000_000 }).toInt(),
  query("limit").optional().isInt({ min: 1, max: 100 }).toInt(),
];

const search = [
  query("search").optional().isString().bail().trim().isLength({ max: 100 }),
];

const optionalDate = (field) =>
  body(field)
    .optional({ values: "null" })
    .isISO8601()
    .withMessage("Must be a valid ISO-8601 date")
    .toDate();
const optionalQueryDate = (field) =>
  query(field).optional().isISO8601().withMessage("Must be a valid ISO-8601 date").bail().toDate();

export const clientListValidators = [...pagination, ...search];
export const clientIdValidators = idParam;
export const entityIdValidators = idParam;
export const clientCreateValidators = [
  body("name").isString().bail().trim().notEmpty().withMessage("Name is required").isLength({ max: 120 }),
  body("companyName").optional({ values: "null" }).isString().bail().trim().isLength({ max: 120 }),
  body("email")
    .optional({ values: "null" })
    .isEmail()
    .withMessage("A valid email is required")
    .bail()
    .isLength({ max: 254 })
    .withMessage("Email must be 254 characters or fewer")
    .bail()
    .customSanitizer((value) => value.toLowerCase()),
  body("phone").optional({ values: "null" }).isString().bail().trim().isLength({ max: 40 }),
  body("website")
    .optional({ values: "null" })
    .isURL({ protocols: ["http", "https"], require_protocol: true })
    .withMessage("Website must be an http or https URL")
    .bail()
    .isLength({ max: 300 })
    .withMessage("Website must be 300 characters or fewer"),
  body("notes").optional({ values: "null" }).isString().bail().trim().isLength({ max: 5000 }),
];
export const clientUpdateValidators = [
  ...idParam,
  body("name").optional().isString().bail().trim().notEmpty().isLength({ max: 120 }),
  body("companyName").optional({ values: "null" }).isString().bail().trim().isLength({ max: 120 }),
  body("email")
    .optional({ values: "null" })
    .isEmail()
    .withMessage("A valid email is required")
    .bail()
    .isLength({ max: 254 })
    .withMessage("Email must be 254 characters or fewer")
    .bail()
    .customSanitizer((value) => value.toLowerCase()),
  body("phone").optional({ values: "null" }).isString().bail().trim().isLength({ max: 40 }),
  body("website")
    .optional({ values: "null" })
    .isURL({ protocols: ["http", "https"], require_protocol: true })
    .withMessage("Website must be an http or https URL")
    .bail()
    .isLength({ max: 300 })
    .withMessage("Website must be 300 characters or fewer"),
  body("notes").optional({ values: "null" }).isString().bail().trim().isLength({ max: 5000 }),
];
export const deleteValidators = [
  ...idParam,
  query("force").optional().isIn(["true", "false"]).toBoolean(),
];

export const projectListValidators = [
  ...pagination,
  ...search,
  query("clientId").optional().isMongoId().withMessage("Must be a valid MongoDB ObjectId"),
  query("status").optional().isIn(PROJECT_STATUSES),
  query("priority").optional().isIn(PRIORITIES),
  optionalQueryDate("dueBefore"),
  optionalQueryDate("dueAfter"),
];
export const projectCreateValidators = [
  body("clientId").isMongoId().withMessage("Must be a valid MongoDB ObjectId"),
  body("name").isString().bail().trim().notEmpty().withMessage("Name is required").isLength({ max: 120 }),
  body("description").optional({ values: "null" }).isString().bail().trim().isLength({ max: 5000 }),
  optionalDate("startDate"),
  optionalDate("dueDate"),
  body("status").optional().isIn(PROJECT_STATUSES),
  body("priority").optional().isIn(PRIORITIES),
  body("budget").optional({ values: "null" }).isFloat({ min: 0 }).toFloat(),
];
export const projectUpdateValidators = [
  ...idParam,
  body("clientId").optional().isMongoId().withMessage("Must be a valid MongoDB ObjectId"),
  body("name").optional().isString().bail().trim().notEmpty().isLength({ max: 120 }),
  body("description").optional({ values: "null" }).isString().bail().trim().isLength({ max: 5000 }),
  optionalDate("startDate"),
  optionalDate("dueDate"),
  body("status").optional().isIn(PROJECT_STATUSES),
  body("priority").optional().isIn(PRIORITIES),
  body("budget").optional({ values: "null" }).isFloat({ min: 0 }).toFloat(),
];

export const taskListValidators = [
  ...pagination,
  ...search,
  query("projectId").optional().isMongoId().withMessage("Must be a valid MongoDB ObjectId"),
  query("status").optional().isIn(TASK_STATUSES),
  query("priority").optional().isIn(PRIORITIES),
  query("assignedMember").optional().isString().bail().trim().isLength({ max: 120 }),
  optionalQueryDate("dueBefore"),
  optionalQueryDate("dueAfter"),
];
export const taskCreateValidators = [
  body("projectId").isMongoId().withMessage("Must be a valid MongoDB ObjectId"),
  body("title").isString().bail().trim().notEmpty().withMessage("Title is required").isLength({ max: 200 }),
  body("description").optional({ values: "null" }).isString().bail().trim().isLength({ max: 5000 }),
  body("assignedMember").optional({ values: "null" }).isString().bail().trim().isLength({ max: 120 }),
  body("status").optional().isIn(TASK_STATUSES),
  body("priority").optional().isIn(PRIORITIES),
  optionalDate("dueDate"),
];
export const taskUpdateValidators = [
  ...idParam,
  body("projectId").optional().isMongoId().withMessage("Must be a valid MongoDB ObjectId"),
  body("title").optional().isString().bail().trim().notEmpty().isLength({ max: 200 }),
  body("description").optional({ values: "null" }).isString().bail().trim().isLength({ max: 5000 }),
  body("assignedMember").optional({ values: "null" }).isString().bail().trim().isLength({ max: 120 }),
  body("status").optional().isIn(TASK_STATUSES),
  body("priority").optional().isIn(PRIORITIES),
  optionalDate("dueDate"),
];

export const activityListValidators = [
  ...pagination,
  query("type").optional().isIn(ACTIVITY_TYPES),
  query("entityType").optional().isIn(ACTIVITY_ENTITY_TYPES),
];
