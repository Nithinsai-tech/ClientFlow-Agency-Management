import { body } from "express-validator";
import {
  BCRYPT_PASSWORD_LIMIT_MESSAGE,
  isBcryptPasswordWithinByteLimit,
} from "../utils/passwords.js";

export const registerValidators = [
  body("name")
    .trim()
    .notEmpty()
    .withMessage("Name is required")
    .isLength({ max: 120 })
    .withMessage("Name must be 120 characters or fewer"),
  body("email")
    .trim()
    .notEmpty()
    .withMessage("Email is required")
    .isEmail()
    .withMessage("A valid email is required")
    .isLength({ max: 254 })
    .withMessage("Email must be 254 characters or fewer")
    .customSanitizer((value) => String(value).toLowerCase()),
  body("password")
    .isString()
    .withMessage("Password is required")
    .bail()
    .isLength({ min: 8, max: 128 })
    .withMessage("Password must be between 8 and 128 characters")
    .bail()
    .custom(isBcryptPasswordWithinByteLimit)
    .withMessage(BCRYPT_PASSWORD_LIMIT_MESSAGE),
  body("agencyName")
    .optional({ values: "falsy" })
    .trim()
    .isLength({ max: 120 })
    .withMessage("Agency name must be 120 characters or fewer"),
];

export const loginValidators = [
  body("email")
    .trim()
    .notEmpty()
    .withMessage("Email is required")
    .isEmail()
    .withMessage("A valid email is required")
    .customSanitizer((value) => String(value).toLowerCase()),
  body("password")
    .isString()
    .withMessage("Password is required")
    .bail()
    .notEmpty()
    .withMessage("Password is required")
    .bail()
    .custom(isBcryptPasswordWithinByteLimit)
    .withMessage(BCRYPT_PASSWORD_LIMIT_MESSAGE),
];
