/*
import jwt from "jsonwebtoken";

export const protect = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Authentication required. Please log in.",
      });
    }

    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Field names must match what generateToken() signs.
    req.user = {
      id: decoded.userId,
      role: decoded.role,
      collegeId: decoded.collegeId,
    };

    next();
  } catch (error) {
    if (error.name === "TokenExpiredError") {
      return res.status(401).json({
        success: false,
        message: "Session expired. Please log in again.",
      });
    }

    return res.status(401).json({
      success: false,
      message: "Invalid authentication token.",
    });
  }
};
*/


import jwt from "jsonwebtoken";
import User from "../models/User.js";
import College from "../models/College.js";

export const protect = async (req, res, next) => {
  // 1. Check authorization header
  const authHeader = req.headers.authorization;

  if (!authHeader?.startsWith("Bearer ")) {
    return res.status(401).json({
      success: false,
      message: "Authentication required. Please log in.",
    });
  }

  const token = authHeader.slice(7).trim();

  if (!token) {
    return res.status(401).json({
      success: false,
      message: "Authentication token is missing.",
    });
  }

  // 2. Verify JWT
  let decoded;

  try {
    if (!process.env.JWT_SECRET) {
      throw new Error("JWT_SECRET is not configured.");
    }

    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch (error) {
    return res.status(401).json({
      success: false,
      message:
        error.name === "TokenExpiredError"
          ? "Session expired. Please log in again."
          : "Invalid authentication token.",
    });
  }

  // 3. Fetch current account from database
  try {
    if (!decoded.userId) {
      return res.status(401).json({
        success: false,
        message: "Invalid authentication token.",
      });
    }

    const user = await User.findById(decoded.userId).select(
      "_id role college verificationStatus isActive"
    );

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Account no longer exists. Please log in again.",
      });
    }

    // 4. Check account status
    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: "Your account has been deactivated.",
      });
    }

    // 5. Check current verification status
    if (user.verificationStatus !== "verified") {
      return res.status(403).json({
        success: false,
        message: "Your account is not verified.",
        verificationStatus: user.verificationStatus,
      });
    }

    // 6. Check college status
    const college = await College.findById(user.college).select("status");

    if (!college || college.status !== "active") {
      return res.status(403).json({
        success: false,
        message: "Your college account is currently unavailable.",
      });
    }

    // 7. Attach current database values to request
    req.user = {
      id: user._id.toString(),
      role: user.role,
      collegeId: user.college.toString(),
    };

    next();
  } catch (error) {
    console.error("Authentication middleware error:", error);

    return res.status(500).json({
      success: false,
      message: "Authentication could not be completed.",
    });
  }
};
