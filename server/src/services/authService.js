import bcrypt from "bcrypt";
import { User } from "../models/User.js";
import { AuthError, ConflictError, NotFoundError, ValidationError } from "../utils/errors.js";
import {
  BCRYPT_PASSWORD_LIMIT_MESSAGE,
  isBcryptPasswordWithinByteLimit,
} from "../utils/passwords.js";
import { createMcpToken, signAccessToken } from "../utils/tokens.js";

const BCRYPT_COST = 12;

function assertSupportedPassword(password) {
  if (!isBcryptPasswordWithinByteLimit(password)) {
    throw new ValidationError(BCRYPT_PASSWORD_LIMIT_MESSAGE, [
      { path: "password", message: BCRYPT_PASSWORD_LIMIT_MESSAGE },
    ]);
  }
}

function publicUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    agencyName: user.agencyName || null,
    mcpTokenPrefix: user.mcpTokenPrefix || null,
    mcpTokenCreatedAt: user.mcpTokenCreatedAt || null,
    createdAt: user.createdAt,
  };
}

export async function registerUser({ name, email, password, agencyName }) {
  assertSupportedPassword(password);
  const normalizedEmail = email.toLowerCase().trim();
  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    throw new ConflictError("An account with this email already exists");
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
  const mcpToken = createMcpToken();
  const user = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    passwordHash,
    agencyName: agencyName?.trim() || undefined,
    mcpTokenHash: mcpToken.hash,
    mcpTokenPrefix: mcpToken.prefix,
    mcpTokenCreatedAt: new Date(),
  });

  return {
    user: publicUser(user),
    token: signAccessToken(user),
    mcpToken: mcpToken.token,
  };
}

export async function loginUser({ email, password }) {
  assertSupportedPassword(password);
  const user = await User.findOne({ email: email.toLowerCase().trim() }).select("+passwordHash");
  if (!user) {
    throw new AuthError("Invalid email or password");
  }

  const matches = await bcrypt.compare(password, user.passwordHash);
  if (!matches) {
    throw new AuthError("Invalid email or password");
  }

  return {
    user: publicUser(user),
    token: signAccessToken(user),
  };
}

export async function getCurrentUser(userId) {
  const user = await User.findById(userId);
  if (!user) {
    throw new NotFoundError("User not found");
  }
  return { user: publicUser(user) };
}

export async function rotateMcpToken(userId) {
  const mcpToken = createMcpToken();
  const user = await User.findByIdAndUpdate(
    userId,
    {
      mcpTokenHash: mcpToken.hash,
      mcpTokenPrefix: mcpToken.prefix,
      mcpTokenCreatedAt: new Date(),
    },
    { new: true },
  );

  if (!user) {
    throw new NotFoundError("User not found");
  }

  return {
    user: publicUser(user),
    mcpToken: mcpToken.token,
  };
}
