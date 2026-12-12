import mongoose from "mongoose";
import { PRIORITIES, PROJECT_STATUSES } from "./businessEnums.js";

const projectSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    clientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Client",
      required: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 5000,
    },
    startDate: {
      type: Date,
    },
    dueDate: {
      type: Date,
    },
    status: {
      type: String,
      enum: PROJECT_STATUSES,
      default: "planning",
      required: true,
    },
    priority: {
      type: String,
      enum: PRIORITIES,
      default: "medium",
      required: true,
    },
    budget: {
      type: Number,
      min: 0,
    },
    relationVersion: {
      type: Number,
      default: 0,
      select: false,
    },
  },
  { timestamps: true },
);

projectSchema.index({ userId: 1, clientId: 1 });
projectSchema.index({ userId: 1, status: 1 });
projectSchema.index({ userId: 1, dueDate: 1 });

export const Project = mongoose.model("Project", projectSchema);
