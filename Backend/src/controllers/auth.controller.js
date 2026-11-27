import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";

import User from "../models/User.js";
import College from "../models/College.js";
import Roster from "../models/Roster.js";
import { sendError } from "../utils/helpers.js";

const generateToken = (user) => {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is not configured.");
  }

  return jwt.sign(
    {
      userId: user._id.toString(),
      role: user.role,
      collegeId: user.college.toString(),
    },
    process.env.JWT_SECRET,
    { expiresIn: "1d" }
  );
};

// Never includes passwordHash.
const formatUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  registrationNumber: user.registrationNumber,
  department: user.department,
  role: user.role,
  college: user.college,
  verificationStatus: user.verificationStatus,
  avatar: user.avatar,
});

// POST /api/auth/login
export const login = async (req, res) => {
  try {
    const { role, collegeCode, registrationNumber, email, password } =
      req.body;

    if (!role || !collegeCode || !password) {
      return sendError(
        res,
        400,
        "Role, college code, and password are required."
      );
    }

    if (!["student", "admin"].includes(role)) {
      return sendError(res, 400, "Invalid login role.");
    }

    const college = await College.findOne({
      code: collegeCode.trim().toUpperCase(),
    }).select("_id");

    if (!college) {
      return sendError(res, 401, "Invalid login credentials.");
    }

    const query = { college: college._id, role };

    if (role === "student") {
      if (!registrationNumber?.trim()) {
        return sendError(res, 400, "Registration number is required.");
      }
      query.registrationNumber = registrationNumber.trim().toUpperCase();
    } else {
      if (!email?.trim()) {
        return sendError(res, 400, "Official email is required.");
      }
      query.email = email.trim().toLowerCase();
    }

    const user = await User.findOne(query).select("+passwordHash");

    // Same message for "no user" and "wrong password".
    if (!user) {
      return sendError(res, 401, "Invalid login credentials.");
    }

    const passwordMatches = await bcrypt.compare(password, user.passwordHash);
    if (!passwordMatches) {
      return sendError(res, 401, "Invalid login credentials.");
    }

    if (!user.isActive) {
      return sendError(res, 403, "Your account is deactivated.");
    }

    if (user.verificationStatus !== "verified") {
      return res.status(403).json({
        success: false,
        message:
          user.verificationStatus === "rejected"
            ? "Your account verification was rejected."
            : "Your account is awaiting verification.",
        verificationStatus: user.verificationStatus,
      });
    }

    return res.status(200).json({
      success: true,
      message: "Login successful.",
      token: generateToken(user),
      user: formatUser(user),
    });
  } catch (error) {
    console.error("Login error:", error.message);
    return sendError(res, 500, "Internal server error.");
  }
};

// POST /api/auth/register-student
// POST /api/auth/register-student
/*
export const registerStudent = async (req, res) => {
  try {
    const {
      collegeCode,
      name,
      registrationNumber,
      email,
      department,
      password,
    } = req.body;

    if (!collegeCode?.trim() || !registrationNumber?.trim() || !password) {
      return sendError(
        res,
        400,
        "College code, registration number and password are required."
      );
    }

    if (password.length < 8) {
      return sendError(res, 400, "Password must be at least 8 characters long.");
    }

    const college = await College.findOne({
      code: collegeCode.trim().toUpperCase(),
      status: "active",
    }).select("_id registrationMode");

    if (!college) {
      return sendError(res, 404, "College code not found.");
    }

    const regNo = registrationNumber.trim().toUpperCase();
    const enteredEmail = email?.trim().toLowerCase() || "";

    const entry = await Roster.findOne({
      college: college._id,
      registrationNumber: regNo,
    });

    let verificationStatus = "pending";

    if (entry) {
      if (entry.claimedBy) {
        return sendError(
          res,
          409,
          "This registration number is already activated. Try signing in."
        );
      }

      // If the roster has an email, it must match what the student typed.
      if (entry.email && entry.email !== enteredEmail) {
        return sendError(
          res,
          403,
          "The email does not match the college records for this registration number."
        );
      }

      verificationStatus = "verified";
    } else if (college.registrationMode === "roster_only") {
      return sendError(
        res,
        403,
        "Your registration number is not in the college records. Please contact your college admin."
      );
    }

    // Roster data is trusted over what the student typed.
    const finalName = entry?.name || name?.trim();
    if (!finalName) {
      return sendError(res, 400, "Name is required.");
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const user = await User.create({
      name: finalName,
      email: enteredEmail || entry?.email || null,
      passwordHash,
      role: "student",
      college: college._id,
      registrationNumber: regNo,
      department: entry?.department || department?.trim() || "",
      verificationStatus,
      verifiedAt: verificationStatus === "verified" ? new Date() : null,
    });

    if (entry) {
      entry.claimedBy = user._id;
      entry.claimedAt = new Date();
      await entry.save();
    }

    return res.status(201).json({
      success: true,
      autoVerified: verificationStatus === "verified",
      message:
        verificationStatus === "verified"
          ? "Account activated. You can sign in now."
          : "Registration submitted. You can sign in once an admin verifies your account.",
    });
  } catch (error) {
    if (error.code === 11000) {
      return sendError(
        res,
        409,
        "This registration number or email is already registered."
      );
    }
    if (error.name === "ValidationError") {
      return sendError(res, 400, error.message);
    }

    console.error("Student registration error:", error.message);
    return sendError(res, 500, "Failed to register. Please try again.");
  }
};
*/
export const registerStudent = async (req, res) => {
  let createdUser = null;

  try {
    const {
      collegeCode,
      name,
      registrationNumber,
      email,
      department,
      password,
    } = req.body;

    // 1. Validate input types and required fields
    if (
      typeof collegeCode !== "string" ||
      !collegeCode.trim() ||
      typeof registrationNumber !== "string" ||
      !registrationNumber.trim() ||
      typeof password !== "string" ||
      !password
    ) {
      return sendError(
        res,
        400,
        "College code, registration number and password are required."
      );
    }

    if (password.length < 8) {
      return sendError(
        res,
        400,
        "Password must be at least 8 characters long."
      );
    }

    const enteredEmail =
      typeof email === "string" ? email.trim().toLowerCase() : "";

    if (enteredEmail && !/^\S+@\S+\.\S+$/.test(enteredEmail)) {
      return sendError(res, 400, "Enter a valid email address.");
    }

    const regNo = registrationNumber.trim().toUpperCase();

    // 2. Find active college
    const college = await College.findOne({
      code: collegeCode.trim().toUpperCase(),
      status: "active",
    }).select("_id registrationMode");

    if (!college) {
      return sendError(res, 404, "College code not found or unavailable.");
    }

    // 3. Check roster
    const entry = await Roster.findOne({
      college: college._id,
      registrationNumber: regNo,
    });

    let verificationStatus = "pending";

    if (entry) {
      if (entry.claimedBy) {
        return sendError(
          res,
          409,
          "This registration number is already activated. Try signing in."
        );
      }

      // Reject only when the student actually supplied a mismatching email.
      if (
        entry.email &&
        enteredEmail &&
        entry.email.toLowerCase() !== enteredEmail
      ) {
        return sendError(
          res,
          403,
          "The email does not match the college records."
        );
      }

      verificationStatus = "verified";
    } else if (college.registrationMode === "roster_only") {
      return sendError(
        res,
        403,
        "Your registration number is not in the college records. Please contact your college admin."
      );
    }

    // 4. Prefer trusted roster information
    const finalName =
      entry?.name ||
      (typeof name === "string" ? name.trim() : "");

    if (!finalName) {
      return sendError(res, 400, "Name is required.");
    }

    const finalEmail = entry?.email || enteredEmail || null;

    const finalDepartment =
      entry?.department ||
      (typeof department === "string" ? department.trim() : "");

    // 5. Hash password and create account
    const passwordHash = await bcrypt.hash(password, 12);

    createdUser = await User.create({
      name: finalName,
      email: finalEmail,
      passwordHash,
      role: "student",
      college: college._id,
      registrationNumber: regNo,
      department: finalDepartment,
      verificationStatus,
      verifiedAt:
        verificationStatus === "verified" ? new Date() : null,
    });

    // 6. Atomically claim roster entry
    if (entry) {
      const claimedEntry = await Roster.findOneAndUpdate(
        {
          _id: entry._id,
          claimedBy: null,
        },
        {
          $set: {
            claimedBy: createdUser._id,
            claimedAt: new Date(),
          },
        },
        { new: true }
      );

      // Another request may have claimed this entry first.
      if (!claimedEntry) {
        await User.findByIdAndDelete(createdUser._id);
        createdUser = null;

        return sendError(
          res,
          409,
          "This registration number has already been activated."
        );
      }
    }

    return res.status(201).json({
      success: true,
      autoVerified: verificationStatus === "verified",
      message:
        verificationStatus === "verified"
          ? "Account activated. You can sign in now."
          : "Registration submitted. You can sign in once an admin verifies your account.",
    });
  } catch (error) {
    // Roll back account if roster claiming failed unexpectedly.
    if (createdUser) {
      try {
        await User.findByIdAndDelete(createdUser._id);
      } catch (rollbackError) {
        console.error("Registration rollback failed:", rollbackError);
      }
    }

    if (error.code === 11000) {
      return sendError(
        res,
        409,
        "This registration number or email is already registered."
      );
    }

    if (error.name === "ValidationError") {
      return sendError(res, 400, error.message);
    }

    console.error("Student registration error:", error);
    return sendError(res, 500, "Failed to register. Please try again.");
  }
};


// POST /api/auth/register-admin  (creates a college and its admin)
export const registerCollegeAdmin = async (req, res) => {
  const {
    collegeName,
    collegeEmail,
    collegePhone,
    collegeAddress,
    collegeWebsite,
    adminName,
    adminEmail,
    password,
  } = req.body;

  if (
    !collegeName?.trim() ||
    !collegeEmail?.trim() ||
    !collegeAddress?.trim() ||
    !adminName?.trim() ||
    !adminEmail?.trim() ||
    !password
  ) {
    return sendError(
      res,
      400,
      "Please provide all required college and admin details."
    );
  }

  if (password.length < 8) {
    return sendError(res, 400, "Password must be at least 8 characters long.");
  }

  const normalizedAdminEmail = adminEmail.trim().toLowerCase();
  const normalizedCollegeEmail = collegeEmail.trim().toLowerCase();

  const session = await mongoose.startSession();

  try {
    const passwordHash = await bcrypt.hash(password, 12);

    let createdCollege;
    let createdAdmin;

    await session.withTransaction(async () => {
      const existingUser = await User.findOne({
        email: normalizedAdminEmail,
      }).session(session);

      if (existingUser) {
        const error = new Error(
          "An account with this admin email already exists."
        );
        error.statusCode = 409;
        throw error;
      }

      let code;
      let existingCollege;
      do {
        code = `COL-${randomBytes(4).toString("hex").toUpperCase()}`;
        existingCollege = await College.findOne({ code }).session(session);
      } while (existingCollege);

      [createdCollege] = await College.create(
        [
          {
            name: collegeName.trim(),
            code,
            email: normalizedCollegeEmail,
            phone: collegePhone?.trim() || "",
            address: collegeAddress.trim(),
            website: collegeWebsite?.trim() || "",
            status: "active",
          },
        ],
        { session }
      );

      [createdAdmin] = await User.create(
        [
          {
            name: adminName.trim(),
            email: normalizedAdminEmail,
            passwordHash,
            role: "admin",
            college: createdCollege._id,
            verificationStatus: "verified",
          },
        ],
        { session }
      );

      createdCollege.admin = createdAdmin._id;
      await createdCollege.save({ session });
    });

    return res.status(201).json({
      success: true,
      message: "College and admin registered successfully.",
      data: {
        college: {
          id: createdCollege._id,
          name: createdCollege.name,
          code: createdCollege.code,
          status: createdCollege.status,
        },
        admin: {
          id: createdAdmin._id,
          name: createdAdmin.name,
          email: createdAdmin.email,
          role: createdAdmin.role,
        },
      },
    });
  } catch (error) {
    console.error("College registration error:", error.message);

    if (error.statusCode) {
      return sendError(res, error.statusCode, error.message);
    }
    if (error.code === 11000) {
      return sendError(
        res,
        409,
        "An account or college with conflicting unique details already exists."
      );
    }
    return sendError(res, 500, "Failed to register college. Please try again.");
  } finally {
    await session.endSession();
  }
};

// GET /api/auth/me
export const getCurrentUser = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);

    if (!user) {
      return sendError(res, 404, "User not found.");
    }

    if (!user.isActive || user.verificationStatus !== "verified") {
      return sendError(res, 403, "Your account is not authorized.");
    }

    return res.status(200).json({ success: true, user: formatUser(user) });
  } catch (error) {
    console.error("Get current user error:", error.message);
    return sendError(res, 500, "Internal server error.");
  }
};

// POST /api/auth/logout
export const logout = async (req, res) => {
  return res.status(200).json({
    success: true,
    message: "Logged out. Clear the stored token on the client.",
  });
};