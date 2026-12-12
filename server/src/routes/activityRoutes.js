import { Router } from "express";
import { authenticate } from "../middleware/authenticate.js";
import { list } from "../controllers/activityController.js";
import { handleValidation } from "../middleware/validate.js";
import { activityListValidators } from "../validators/businessValidators.js";

const router = Router();

router.get("/", authenticate, activityListValidators, handleValidation, list);

export default router;
