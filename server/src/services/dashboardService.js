import { ActivityLog } from "../models/ActivityLog.js";
import { Client } from "../models/Client.js";
import { Project } from "../models/Project.js";
import { Task } from "../models/Task.js";
import { PROJECT_STATUSES, TASK_STATUSES } from "../models/businessEnums.js";
import { toObjectId } from "../utils/business.js";

function statusCounts(rows, statuses) {
  const counts = Object.fromEntries(statuses.map((status) => [status, 0]));
  for (const row of rows) counts[row._id] = row.count;
  return counts;
}

export async function getDashboardSummary(userId) {
  const ownerId = toObjectId(userId, "userId");
  const [clients, projectRows, taskRows, overdueTasks, recentActivity] = await Promise.all([
    Client.countDocuments({ userId: ownerId }),
    Project.aggregate([
      { $match: { userId: ownerId } },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),
    Task.aggregate([
      { $match: { userId: ownerId } },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),
    Task.countDocuments({
      userId: ownerId,
      dueDate: { $lt: new Date() },
      status: { $ne: "completed" },
    }),
    ActivityLog.find({ userId: ownerId })
      .sort({ createdAt: -1, _id: -1 })
      .limit(5)
      .lean(),
  ]);
  const projectsByStatus = statusCounts(projectRows, PROJECT_STATUSES);
  const tasksByStatus = statusCounts(taskRows, TASK_STATUSES);

  return {
    clients: { total: clients },
    projects: {
      total: Object.values(projectsByStatus).reduce((total, count) => total + count, 0),
      byStatus: projectsByStatus,
    },
    tasks: {
      total: Object.values(tasksByStatus).reduce((total, count) => total + count, 0),
      byStatus: tasksByStatus,
      overdue: overdueTasks,
    },
    recentActivity,
  };
}
