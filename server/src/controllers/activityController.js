import { asyncHandler } from "../utils/asyncHandler.js";
import { listActivity } from "../services/activityService.js";

export const list = asyncHandler(async (req, res) => {
  res.status(200).json(await listActivity(req.user.id, req.query));
});
