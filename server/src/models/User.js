import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    agencyName: {
      type: String,
      trim: true,
      maxlength: 120,
    },
    mcpTokenHash: {
      type: String,
      unique: true,
      sparse: true,
      select: false,
    },
    mcpTokenPrefix: {
      type: String,
      maxlength: 16,
    },
    mcpTokenCreatedAt: {
      type: Date,
    },
  },
  { timestamps: true },
);

export const User = mongoose.model("User", userSchema);
