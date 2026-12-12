import { ActivityLog } from "../models/ActivityLog.js";
import { ACTIVITY_ENTITY_TYPES, ACTIVITY_TYPES } from "../models/businessEnums.js";
import { getPagination, toObjectId } from "../utils/business.js";
import { ValidationError } from "../utils/errors.js";

export async function recordActivities(session, activities, source = "dashboard") {
  if (!activities.length) return;
  await ActivityLog.create(
    activities.map((activity) => ({ ...activity, source })),
    { session, ordered: true },
  );
}

export async function listActivity(userId, filters = {}) {
  const ownerId = toObjectId(userId, "userId");
  if (filters.type && !ACTIVITY_TYPES.includes(filters.type)) {
    throw new ValidationError("Validation failed", [
      { path: "type", message: "Unsupported activity type" },
    ]);
  }
  if (filters.entityType && !ACTIVITY_ENTITY_TYPES.includes(filters.entityType)) {
    throw new ValidationError("Validation failed", [
      { path: "entityType", message: "Unsupported activity entity type" },
    ]);
  }

  const { page, limit, skip } = getPagination(filters);
  const query = { userId: ownerId };
  if (filters.type) query.type = filters.type;
  if (filters.entityType) query.entityType = filters.entityType;

  const [activities, total] = await Promise.all([
    ActivityLog.find(query)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    ActivityLog.countDocuments(query),
  ]);
  return {
    activities,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  };
}
