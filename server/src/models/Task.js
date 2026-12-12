import mongoose from "mongoose";
import { PRIORITIES, TASK_STATUSES } from "./businessEnums.js";

const taskSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 5000,
    },
    assignedMember: {
      type: String,
      trim: true,
      maxlength: 120,
    },
    status: {
      type: String,
      enum: TASK_STATUSES,
      default: "todo",
      required: true,
    },
    priority: {
      type: String,
      enum: PRIORITIES,
      default: "medium",
      required: true,
    },
    dueDate: {
      type: Date,
    },
  },
  { timestamps: true },
);

taskSchema.index({ userId: 1, projectId: 1 });
taskSchema.index({ userId: 1, status: 1 });
taskSchema.index({ userId: 1, dueDate: 1 });

export const Task = mongoose.model("Task", taskSchema);
