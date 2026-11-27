import mongoose from "mongoose";

export const isValidId = (id) => mongoose.isValidObjectId(id);

export const sendError = (res, status, message) =>
  res.status(status).json({ success: false, message });

// Stops user input from being treated as a regex pattern.
export const escapeRegex = (text) =>
  String(text).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");