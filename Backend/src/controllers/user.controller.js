import User from "../models/User.js";
import Match from "../models/Match.js";
import { sendError } from "../utils/helpers.js";

// GET /api/users/profile
export const getUserProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).populate(
      "college",
      "name code"
    );

    if (!user) {
      return sendError(res, 404, "User not found.");
    }

    return res.status(200).json({ success: true, user });
  } catch (error) {
    console.error("Get profile error:", error.message);
    return sendError(res, 500, "Failed to fetch profile.");
  }
};

// PATCH /api/users/profile
export const updateUserProfile = async (req, res) => {
  try {
    const { name } = req.body;

    if (typeof name !== "string" || !name.trim()) {
      return sendError(res, 400, "A valid name is required.");
    }

    const user = await User.findByIdAndUpdate(
      req.user.id,
      { $set: { name: name.trim() } },
      { new: true, runValidators: true }
    );

    if (!user) {
      return sendError(res, 404, "User not found.");
    }

    return res
      .status(200)
      .json({ success: true, message: "Profile updated.", user });
  } catch (error) {
    console.error("Update profile error:", error.message);
    return sendError(res, 500, "Failed to update profile.");
  }
};

// GET /api/users/matches
export const getMyMatches = async (req, res) => {
  try {
    const matches = await Match.find({
      status: { $ne: "Rejected" },
      college: req.user.collegeId,
      $or: [
        { lostReportOwner: req.user.id },
        { foundReportOwner: req.user.id },
      ],
    })
      .populate("lostReport", "title location")
      .populate("foundReport", "title location")
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({ success: true, count: matches.length, matches });
  } catch (error) {
    console.error("Get matches error:", error.message);
    return sendError(res, 500, "Failed to fetch matches.");
  }
};