import mongoose from "mongoose";

const clientSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    companyName: {
      type: String,
      trim: true,
      maxlength: 120,
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      maxlength: 254,
    },
    phone: {
      type: String,
      trim: true,
      maxlength: 40,
    },
    website: {
      type: String,
      trim: true,
      maxlength: 300,
      validate: {
        validator(value) {
          if (!value) return true;
          try {
            const url = new URL(value);
            return url.protocol === "http:" || url.protocol === "https:";
          } catch {
            return false;
          }
        },
        message: "Website must be an http or https URL",
      },
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 5000,
    },
    relationVersion: {
      type: Number,
      default: 0,
      select: false,
    },
  },
  { timestamps: true },
);

clientSchema.index({ userId: 1, createdAt: -1 });
clientSchema.index({ userId: 1, email: 1 });

export const Client = mongoose.model("Client", clientSchema);
