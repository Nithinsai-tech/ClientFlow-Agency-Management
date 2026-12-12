import { Router } from "express";
import { authenticate } from "../middleware/authenticate.js";
import { handleValidation } from "../middleware/validate.js";
import { create, get, list, remove, update } from "../controllers/projectController.js";
import {
  deleteValidators,
  entityIdValidators,
  projectCreateValidators,
  projectListValidators,
  projectUpdateValidators,
} from "../validators/businessValidators.js";

const router = Router();

router.use(authenticate);
router.get("/", projectListValidators, handleValidation, list);
router.post("/", projectCreateValidators, handleValidation, create);
router.get("/:id", entityIdValidators, handleValidation, get);
router.patch("/:id", projectUpdateValidators, handleValidation, update);
router.delete("/:id", deleteValidators, handleValidation, remove);

export default router;
