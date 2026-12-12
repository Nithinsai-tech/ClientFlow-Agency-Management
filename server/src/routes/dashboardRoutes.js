import { Router } from "express";
import { authenticate } from "../middleware/authenticate.js";
import { summary } from "../controllers/dashboardController.js";

const router = Router();

router.get("/summary", authenticate, summary);

export default router;
