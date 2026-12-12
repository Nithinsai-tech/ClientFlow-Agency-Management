import { Router } from "express";
import { mongoStatus } from "../config/db.js";

const router = Router();

router.get("/", (req, res) => {
  const status = mongoStatus();
  res.status(status.ok ? 200 : 503).json(status);
});

export default router;
