import { Router } from "express";
import { authenticate } from "../middleware/authenticate.js";
import { handleValidation } from "../middleware/validate.js";
import { create, get, list, remove, update } from "../controllers/taskController.js";
import {
  deleteValidators,
  entityIdValidators,
  taskCreateValidators,
  taskListValidators,
  taskUpdateValidators,
} from "../validators/businessValidators.js";

const router = Router();

router.use(authenticate);
router.get("/", taskListValidators, handleValidation, list);
router.post("/", taskCreateValidators, handleValidation, create);
router.get("/:id", entityIdValidators, handleValidation, get);
router.patch("/:id", taskUpdateValidators, handleValidation, update);
router.delete("/:id", entityIdValidators, handleValidation, remove);

export default router;
