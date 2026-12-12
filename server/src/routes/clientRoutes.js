import { Router } from "express";
import { authenticate } from "../middleware/authenticate.js";
import { handleValidation } from "../middleware/validate.js";
import { create, get, list, remove, update } from "../controllers/clientController.js";
import {
  clientCreateValidators,
  clientIdValidators,
  clientListValidators,
  clientUpdateValidators,
  deleteValidators,
} from "../validators/businessValidators.js";

const router = Router();

router.use(authenticate);
router.get("/", clientListValidators, handleValidation, list);
router.post("/", clientCreateValidators, handleValidation, create);
router.get("/:id", clientIdValidators, handleValidation, get);
router.patch("/:id", clientUpdateValidators, handleValidation, update);
router.delete("/:id", deleteValidators, handleValidation, remove);

export default router;
