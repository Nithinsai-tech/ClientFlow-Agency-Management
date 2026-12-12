import { rateLimit } from "express-rate-limit";

const windowMs = 15 * 60 * 1000;

function limiter(limit) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many attempts. Try again later." },
  });
}

export const authRateLimit = limiter(10);
export const apiRateLimit = limiter(300);
