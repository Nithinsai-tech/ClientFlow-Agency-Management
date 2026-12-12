import { Router } from "express";
import { login, me, register, rotateToken } from "../controllers/authController.js";
import { authenticate } from "../middleware/authenticate.js";
import { authRateLimit } from "../middleware/rateLimit.js";
import { handleValidation } from "../middleware/validate.js";
import { loginValidators, registerValidators } from "../validators/authValidators.js";

const router = Router();

router.post("/register", authRateLimit, registerValidators, handleValidation, register);
router.post("/login", authRateLimit, loginValidators, handleValidation, login);
router.get("/me", authenticate, me);
router.post("/mcp-token", authenticate, rotateToken);

export default router;
