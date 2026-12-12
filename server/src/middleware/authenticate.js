import { User } from "../models/User.js";
import { AuthError } from "../utils/errors.js";
import { verifyAccessToken } from "../utils/tokens.js";

export async function authenticate(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    next(new AuthError("Authentication required"));
    return;
  }

  const token = header.slice("Bearer ".length).trim();
  if (!token || token.startsWith("cf_live_")) {
    next(new AuthError("Invalid or expired token"));
    return;
  }

  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch (error) {
    if (
      error?.name === "JsonWebTokenError" ||
      error?.name === "TokenExpiredError" ||
      error?.name === "NotBeforeError"
    ) {
      next(new AuthError("Invalid or expired token"));
    } else {
      next(error);
    }
    return;
  }

  if (typeof payload?.sub !== "string" || !/^[a-f\d]{24}$/i.test(payload.sub)) {
    next(new AuthError("Invalid or expired token"));
    return;
  }

  let user;
  try {
    user = await User.findById(payload.sub);
  } catch (error) {
    next(error);
    return;
  }

  if (!user) {
    next(new AuthError("Invalid or expired token"));
    return;
  }

  req.user = { id: user._id.toString(), email: user.email };
  next();
}
