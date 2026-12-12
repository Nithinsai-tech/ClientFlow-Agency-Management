import { asyncHandler } from "../utils/asyncHandler.js";
import { getDashboardSummary } from "../services/dashboardService.js";

export const summary = asyncHandler(async (req, res) => {
  res.status(200).json({ summary: await getDashboardSummary(req.user.id) });
});
