import mongoose from "mongoose";
import Report from "../models/Report.js";
import User from "../models/User.js";
import Claim from "../models/Claim.js";
import Match from "../models/Match.js";
import Roster from "../models/Roster.js";
import College from "../models/College.js";
import { generateMatchesForReport } from "../services/matching.service.js";
import { createNotification } from "../services/notification.service.js"
import { isValidId, sendError, escapeRegex } from "../utils/helpers.js";

const college = (req) => req.user.collegeId;

// POST /api/admin/students/import   body: { students: [{ registrationNumber, name, email, department }] }
// The browser parses the CSV and sends the rows as JSON.
export const importRoster = async (req, res) => {
  try {
    const { students } = req.body;

    if (!Array.isArray(students) || students.length === 0) {
      return sendError(res, 400, "Provide a non-empty students array.");
    }
    if (students.length > 5000) {
      return sendError(res, 400, "Import at most 5000 rows at a time.");
    }

    const valid = [];
    const invalid = [];
    const seen = new Set();

    students.forEach((row, index) => {
      const regNo = String(row.registrationNumber ?? "").trim().toUpperCase();
      const name = String(row.name ?? "").trim();
      const email = String(row.email ?? "").trim().toLowerCase();
      const department = String(row.department ?? "").trim();
      const line = index + 1;

      if (!regNo || !name) {
        invalid.push({ row: line, reason: "Missing registration number or name." });
        return;
      }
      if (email && !/^\S+@\S+\.\S+$/.test(email)) {
        invalid.push({ row: line, reason: `Invalid email: ${email}` });
        return;
      }
      if (seen.has(regNo)) {
        invalid.push({ row: line, reason: `Duplicate in file: ${regNo}` });
        return;
      }

      seen.add(regNo);
      valid.push({ regNo, name, email, department });
    });

    let added = 0;
    let updated = 0;
    /*
        if (valid.length > 0) {
          const result = await Roster.bulkWrite(
            valid.map((v) => ({
              updateOne: {
                filter: { college: college(req), registrationNumber: v.regNo },
                update: {
                  $set: { name: v.name, email: v.email, department: v.department },
                },
                upsert: true,
              },
            })),
            { ordered: false }
          );
    
          added = result.upsertedCount;
          updated = result.matchedCount;
        }
    */
    if (valid.length > 0) {
      // Find roster entries already linked to activated student accounts.
      const claimedEntries = await Roster.find({
        college: college(req),
        registrationNumber: { $in: valid.map((v) => v.regNo) },
        claimedBy: { $ne: null },
      })
        .select("registrationNumber")
        .lean();

      const claimedNumbers = new Set(
        claimedEntries.map((entry) => entry.registrationNumber)
      );

      // Do not overwrite roster details for activated students.
      const safeRows = valid.filter((v) => {
        if (claimedNumbers.has(v.regNo)) {
          invalid.push({
            row: students.findIndex(
              (student) =>
                String(student.registrationNumber ?? "")
                  .trim()
                  .toUpperCase() === v.regNo
            ) + 1,
            reason: `Already activated; roster entry was not changed: ${v.regNo}`,
          });
          return false;
        }

        return true;
      });

      if (safeRows.length > 0) {
        const result = await Roster.bulkWrite(
          safeRows.map((v) => ({
            updateOne: {
              filter: {
                college: college(req),
                registrationNumber: v.regNo,
              },
              update: {
                $set: {
                  name: v.name,
                  email: v.email,
                  department: v.department,
                },
              },
              upsert: true,
            },
          })),
          { ordered: false }
        );

        added = result.upsertedCount;
        updated = result.modifiedCount;
      }
    }

    return res.status(200).json({
      success: true,
      message: `${added} added, ${updated} updated, ${invalid.length} skipped.`,
      summary: { added, updated, skipped: invalid.length },
      invalid: invalid.slice(0, 50), // first 50 problems only
    });
  } catch (error) {
    return fail(res, error, "Failed to import student list.");
  }
};

// PATCH /api/admin/students/bulk-status
// body: { status: "verified" | "rejected", ids: [...] }  or  { status, allPending: true }
/*
export const bulkUpdateStudents = async (req, res) => {
  try {
    const { status, ids, allPending } = req.body;

    if (!["verified", "rejected"].includes(status)) {
      return sendError(res, 400, "Status must be verified or rejected.");
    }

    const filter = { college: college(req), role: "student" };

    if (allPending === true) {
      filter.verificationStatus = "pending";
    } else if (
      Array.isArray(ids) &&
      ids.length > 0 &&
      ids.length <= 1000 &&
      ids.every(isValidId)
    ) {
      filter._id = { $in: ids };
    } else {
      return sendError(
        res,
        400,
        "Provide up to 1000 valid student IDs, or set allPending to true."
      );
    }

    const result = await User.updateMany(filter, {
      $set: {
        verificationStatus: status,
        verifiedBy: status === "verified" ? req.user.id : null,
        verifiedAt: status === "verified" ? new Date() : null,
      },
    });

    return res.status(200).json({
      success: true,
      message: `${result.modifiedCount} student(s) marked ${status}.`,
      modified: result.modifiedCount,
    });
  } catch (error) {
    return fail(res, error, "Failed to update students.");
  }
};
*/
export const bulkUpdateStudents = async (req, res) => {
  try {
    const { status, ids, allPending } = req.body;

    if (!["verified", "rejected"].includes(status)) {
      return sendError(res, 400, "Invalid verification status.");
    }

    const filter = {
      college: college(req),
      role: "student",
    };

    if (allPending === true) {
      filter.verificationStatus = "pending";
    } else if (
      Array.isArray(ids) &&
      ids.length > 0 &&
      ids.length <= 1000 &&
      ids.every(isValidId)
    ) {
      filter._id = { $in: ids };
    } else {
      return sendError(
        res,
        400,
        "Provide valid student IDs or set allPending to true."
      );
    }

    const candidates = await User.find(filter).select(
      "_id college verificationStatus"
    );

    const updatedStudents = await Promise.all(
      candidates
        .filter((student) => student.verificationStatus !== status)
        .map((student) =>
          User.findOneAndUpdate(
            {
              _id: student._id,
              college: college(req),
              role: "student",
              verificationStatus: student.verificationStatus,
            },
            {
              $set: {
                verificationStatus: status,
                verifiedBy: status === "verified" ? req.user.id : null,
                verifiedAt: status === "verified" ? new Date() : null,
              },
            },
            { new: true, runValidators: true }
          ).select("_id college")
        )
    );

    const changedStudents = updatedStudents.filter(Boolean);
    const isVerified = status === "verified";

    await Promise.all(
      changedStudents.map((student) =>
        createNotification({
          recipient: student._id,
          college: student.college,
          type: isVerified
            ? "student_verified"
            : "student_verification_rejected",
          title: isVerified
            ? "Account Verified"
            : "Verification Rejected",
          message: isVerified
            ? "Your student account has been verified. You can now log in."
            : "Your student account verification was rejected. Please contact your college admin.",
        })
      )
    );

    return res.status(200).json({
      success: true,
      message: `${changedStudents.length} student(s) marked ${status}.`,
      modified: changedStudents.length,
    });
  } catch (error) {
    return fail(res, error, "Failed to update students.");
  }
};

// GET /api/admin/settings
export const getSettings = async (req, res) => {
  try {
    const doc = await College.findById(college(req)).select(
      "name code registrationMode"
    );
    return res.status(200).json({ success: true, settings: doc });
  } catch (error) {
    return fail(res, error, "Failed to fetch settings.");
  }
};

// PATCH /api/admin/settings   body: { registrationMode }
export const updateSettings = async (req, res) => {
  try {
    const { registrationMode } = req.body;

    if (!["roster_only", "roster_or_manual", "manual_only"].includes(registrationMode)) {
      return sendError(res, 400, "Invalid registration mode.");
    }

    const doc = await College.findByIdAndUpdate(
      college(req),
      { $set: { registrationMode } },
      { new: true }
    ).select("name code registrationMode");

    return res.status(200).json({ success: true, settings: doc });
  } catch (error) {
    return fail(res, error, "Failed to update settings.");
  }
};

const fail = (res, error, message) => {
  console.error(message, error.message);
  return sendError(res, 500, message);
};

// ---------- Dashboard ----------

// GET /api/admin/dashboard
export const getDashboardStats = async (req, res) => {
  try {
    const scope = { college: college(req) };

    const [
      totalReports,
      pendingReports,
      publishedReports,
      rejectedReports,
      resolvedReports,
      totalStudents,
      pendingStudents,
      pendingClaims,
      suggestedMatches,
    ] = await Promise.all([
      Report.countDocuments(scope),
      Report.countDocuments({ ...scope, status: "pending" }),
      Report.countDocuments({ ...scope, status: "published" }),
      Report.countDocuments({ ...scope, status: "rejected" }),
      Report.countDocuments({ ...scope, status: "resolved" }),
      User.countDocuments({ ...scope, role: "student" }),
      User.countDocuments({
        ...scope,
        role: "student",
        verificationStatus: "pending",
      }),
      Claim.countDocuments({ ...scope, status: { $in: ["pending", "under_review"] } }),
      Match.countDocuments({ ...scope, status: "Suggested" }),
    ]);

    return res.status(200).json({
      success: true,
      stats: {
        totalReports,
        pendingReports,
        publishedReports,
        rejectedReports,
        resolvedReports,
        totalStudents,
        pendingStudents,
        pendingClaims,
        suggestedMatches,
      },
    });
  } catch (error) {
    return fail(res, error, "Failed to fetch dashboard statistics.");
  }
};

// ---------- Reports ----------

// GET /api/admin/reports?status=pending&type=lost
export const getReports = async (req, res) => {
  try {
    const { status, type } = req.query;
    const filter = { college: college(req) };

    if (status) {
      if (!["pending", "published", "rejected", "resolved", "archived"].includes(status)) {
        return sendError(res, 400, "Invalid status filter.");
      }
      filter.status = status;
    }

    if (type) {
      if (!["lost", "found"].includes(type)) {
        return sendError(res, 400, "Invalid type filter.");
      }
      filter.type = type;
    }

    const reports = await Report.find(filter)
      .populate("reportedBy", "name registrationNumber")
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({ success: true, count: reports.length, reports });
  } catch (error) {
    return fail(res, error, "Failed to fetch reports.");
  }
};

// Which current statuses may move to each new status.
const REPORT_TRANSITIONS = {
  published: ["pending"],
  rejected: ["pending"],
  resolved: ["published"],
};

// PATCH /api/admin/reports/:reportId/status   body: { status, note? }
/*
export const updateReportStatus = async (req, res) => {
  try {
    const { reportId } = req.params;
    const { status, note } = req.body;

    if (!isValidId(reportId)) {
      return sendError(res, 400, "Invalid report ID.");
    }

    if (!REPORT_TRANSITIONS[status]) {
      return sendError(res, 400, "Status must be published, rejected or resolved.");
    }

    const update = { status };

    if (status === "resolved") {
      update.resolvedAt = new Date();
    } else {
      update.reviewedBy = req.user.id;
      update.reviewedAt = new Date();
    }

    if (status === "rejected" && typeof note === "string") {
      update.moderationNote = note.trim();
    }

    const report = await Report.findOneAndUpdate(
      {
        _id: reportId,
        college: college(req),
        status: { $in: REPORT_TRANSITIONS[status] },
      },
      { $set: update },
      { new: true, runValidators: true }
    ).populate("reportedBy", "name registrationNumber");

    if (!report) {
      return sendError(
        res,
        404,
        "Report not found, or it cannot move to that status from its current one."
      );
    }

    if (status === "published") {
      await createNotification({
        recipient: report.reportedBy._id,
        college: report.college,
        type: "report_published",
        title: "Report Approved",
        message: "Your report has been published.",
        relatedReport: report._id,
      });
    }

    if (status === "rejected") {
      await createNotification({
        recipient: report.reportedBy._id,
        college: report.college,
        type: "report_rejected",
        title: "Report Rejected",
        message: note || "Your report was rejected.",
        relatedReport: report._id,
      });
    }

    return res
      .status(200)
      .json({ success: true, message: `Report ${status}.`, report });
  } catch (error) {
    return fail(res, error, "Failed to update report.");
  }
};
*/
export const updateReportStatus = async (req, res) => {
  try {
    const { reportId } = req.params;
    const { status, note } = req.body;

    if (!isValidId(reportId)) {
      return sendError(res, 400, "Invalid report ID.");
    }

    if (!["published", "rejected", "resolved"].includes(status)) {
      return sendError(
        res,
        400,
        "Status must be published, rejected or resolved."
      );
    }

    if (note !== undefined && typeof note !== "string") {
      return sendError(res, 400, "Moderation note must be text.");
    }

    const cleanNote = note?.trim() || "";

    if (cleanNote.length > 1000) {
      return sendError(
        res,
        400,
        "Moderation note cannot exceed 1000 characters."
      );
    }

    if (status === "rejected" && !cleanNote) {
      return sendError(
        res,
        400,
        "A reason is required when rejecting a report."
      );
    }

    const allowedPreviousStatuses = {
      published: ["pending"],
      rejected: ["pending"],
      resolved: ["published"],
    };

    const update = { status };

    if (status === "published" || status === "rejected") {
      update.reviewedBy = req.user.id;
      update.reviewedAt = new Date();
      update.moderationNote = status === "rejected" ? cleanNote : "";
    }

    if (status === "resolved") {
      update.resolvedAt = new Date();
    }

    const report = await Report.findOneAndUpdate(
      {
        _id: reportId,
        college: college(req),
        status: { $in: allowedPreviousStatuses[status] },
      },
      { $set: update },
      { new: true, runValidators: true }
    ).populate("reportedBy", "name registrationNumber");

    if (!report) {
      return sendError(
        res,
        404,
        "Report not found, or it cannot move to that status from its current status."
      );
    }

    let matchesCreated = 0;
    if (status === "published") {
      await createNotification({
        recipient: report.reportedBy._id,
        college: report.college,
        type: "report_published",
        title: "Report Approved",
        message: "Your report has been published.",
        relatedReport: report._id,
      });

      try {
        const result = await generateMatchesForReport(report);
        matchesCreated = result.created;
      } catch (matchingError) {
        console.error("Automatic matching failed:", matchingError);
      }
    }
    // Remove stale suggestions when a report is no longer active.
    if (status === "rejected" || status === "resolved") {
      await Match.updateMany(
        {
          college: report.college,
          status: "Suggested",
          $or: [
            { lostReport: report._id },
            { foundReport: report._id },
          ],
        },
        {
          $set: {
            status: "Rejected",
          },
        }
      );
    }
    
    if (status === "rejected") {
      await createNotification({
        recipient: report.reportedBy._id,
        college: report.college,
        type: "report_rejected",
        title: "Report Rejected",
        message: cleanNote,
        relatedReport: report._id,
      });
    }

    return res.status(200).json({
      success: true,
      message: `Report ${status}.`,
      report,
      matchesCreated,
    });
  } catch (error) {
    return fail(res, error, "Failed to update report.");
  }
};

// ---------- Students ----------

const STUDENT_FIELDS =
  "name email registrationNumber department verificationStatus isActive createdAt";

// GET /api/admin/students?status=pending&search=aman&page=1&limit=25
export const getStudents = async (req, res) => {
  try {
    const { status, search, page = 1, limit = 25 } = req.query;
    const scope = { college: college(req), role: "student" };
    const filter = { ...scope };

    if (status) {
      if (!["pending", "verified", "rejected"].includes(status)) {
        return sendError(res, 400, "Invalid status filter.");
      }
      filter.verificationStatus = status;
    }

    if (search) {
      const pattern = { $regex: escapeRegex(search), $options: "i" };
      filter.$or = [
        { name: pattern },
        { registrationNumber: pattern },
        { department: pattern },
      ];
    }

    const pageNumber = Math.max(1, Number(page) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(limit) || 25));

    const [students, total, all, verified, pending, rejected] =
      await Promise.all([
        User.find(filter)
          .select(STUDENT_FIELDS)
          .sort({ createdAt: -1 })
          .skip((pageNumber - 1) * pageSize)
          .limit(pageSize)
          .lean(),
        User.countDocuments(filter),
        User.countDocuments(scope),
        User.countDocuments({ ...scope, verificationStatus: "verified" }),
        User.countDocuments({ ...scope, verificationStatus: "pending" }),
        User.countDocuments({ ...scope, verificationStatus: "rejected" }),
      ]);

    return res.status(200).json({
      success: true,
      students,
      counts: { total: all, verified, pending, rejected },
      pagination: {
        total,
        page: pageNumber,
        limit: pageSize,
        totalPages: Math.ceil(total / pageSize),
      },
    });
  } catch (error) {
    return fail(res, error, "Failed to fetch students.");
  }
};



// PATCH /api/admin/students/:studentId/status   body: { status }
/*
export const updateStudentStatus = async (req, res) => {
  try {
    const { studentId } = req.params;
    const { status } = req.body;

    if (!isValidId(studentId)) {
      return sendError(res, 400, "Invalid student ID.");
    }

    if (!["verified", "rejected", "pending"].includes(status)) {
      return sendError(res, 400, "Status must be verified, rejected or pending.");
    }

    const student = await User.findOneAndUpdate(
      { _id: studentId, college: college(req), role: "student" },
      {
        $set: {
          verificationStatus: status,
          verifiedBy: status === "verified" ? req.user.id : null,
          verifiedAt: status === "verified" ? new Date() : null,
        },
      },
      { new: true, runValidators: true }
    ).select(STUDENT_FIELDS);

    if (!student) {
      return sendError(res, 404, "Student not found in your college.");
    }

    return res
      .status(200)
      .json({ success: true, message: `Student marked ${status}.`, student });
  } catch (error) {
    return fail(res, error, "Failed to update student.");
  }
};
*/
export const updateStudentStatus = async (req, res) => {
  try {
    const { studentId } = req.params;
    const { status } = req.body;

    if (!isValidId(studentId)) {
      return sendError(res, 400, "Invalid student ID.");
    }

    if (!["verified", "rejected", "pending"].includes(status)) {
      return sendError(
        res,
        400,
        "Status must be verified, rejected or pending."
      );
    }

    const filter = {
      _id: studentId,
      college: college(req),
      role: "student",
    };

    const existingStudent = await User.findOne(filter).select(
      "_id verificationStatus"
    );

    if (!existingStudent) {
      return sendError(res, 404, "Student not found in your college.");
    }

    const previousStatus = existingStudent.verificationStatus;

    const student = await User.findOneAndUpdate(
      filter,
      {
        $set: {
          verificationStatus: status,
          verifiedBy: status === "verified" ? req.user.id : null,
          verifiedAt: status === "verified" ? new Date() : null,
        },
      },
      { new: true, runValidators: true }
    ).select(STUDENT_FIELDS);

    if (!student) {
      return sendError(res, 404, "Student not found in your college.");
    }

    // Notify only when the verification status actually changes.
    if (previousStatus !== status && status !== "pending") {
      const isVerified = status === "verified";

      await createNotification({
        recipient: student._id,
        college: student.college,
        type: isVerified
          ? "student_verified"
          : "student_verification_rejected",
        title: isVerified
          ? "Account Verified"
          : "Verification Rejected",
        message: isVerified
          ? "Your student account has been verified. You can now log in."
          : "Your student account verification was rejected. Please contact your college admin.",
      });
    }

    return res.status(200).json({
      success: true,
      message: `Student marked ${status}.`,
      student,
    });
  } catch (error) {
    return fail(res, error, "Failed to update student.");
  }
};

// ---------- Claims ----------

// GET /api/admin/claims?status=pending
export const getClaims = async (req, res) => {
  try {
    const { status } = req.query;
    const filter = { college: college(req) };

    if (status) {
      if (!["pending", "under_review", "approved", "rejected", "withdrawn"].includes(status)) {
        return sendError(res, 400, "Invalid claim status filter.");
      }
      filter.status = status;
    }

    const claims = await Claim.find(filter)
      .populate("claimedBy", "name registrationNumber")
      .populate("report", "title type location")
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({ success: true, count: claims.length, claims });
  } catch (error) {
    return fail(res, error, "Failed to fetch claims.");
  }
};

// PATCH /api/admin/claims/:claimId/status   body: { status, reason? }
/*
export const updateClaimStatus = async (req, res) => {
  try {
    const { claimId } = req.params;
    const { status, reason } = req.body;

    if (!isValidId(claimId)) {
      return sendError(res, 400, "Invalid claim ID.");
    }

    if (!["approved", "rejected"].includes(status)) {
      return sendError(res, 400, "Status must be approved or rejected.");
    }
    const cleanReason = typeof reason === "string" ? reason.trim() : "";

    if (cleanReason.length > 1000) {
      return sendError(
        res,
        400,
        "Decision reason cannot exceed 1000 characters."
      );
    }
    const claim = await Claim.findOneAndUpdate(
      {
        _id: claimId,
        college: college(req),
        status: { $in: ["pending", "under_review"] },
      },
      {
        $set: {
          status,
          reviewedBy: req.user.id,
          reviewedAt: new Date(),
          decisionReason: cleanReason,
        },
      },
      { new: true, runValidators: true }
    )
      .populate("claimedBy", "name registrationNumber")
      .populate("report", "title type location");

    if (!claim) {
      return sendError(res, 404, "Pending claim not found in your college.");
    }

    if (status === "approved") {
      await createNotification({
        recipient: claim.claimedBy._id,
        college: claim.college,
        type: "claim_approved",
        title: "Claim Approved",
        message: "Your claim has been approved.",
        relatedClaim: claim._id,
      });
    }

    if (status === "rejected") {
      await createNotification({
        recipient: claim.claimedBy._id,
        college: claim.college,
        type: "claim_rejected",
        title: "Claim Rejected",
        message: cleanReason || "Claim rejected.",
        relatedClaim: claim._id,
      });
    }
    return res
      .status(200)
      .json({ success: true, message: `Claim ${status}.`, claim });
  } catch (error) {
    return fail(res, error, "Failed to update claim.");
  }
};
*/
export const updateClaimStatus = async (req, res) => {
  const session = await mongoose.startSession();

  try {
    const { claimId } = req.params;
    const { status, reason } = req.body;

    if (!isValidId(claimId)) {
      return sendError(res, 400, "Invalid claim ID.");
    }

    if (!["approved", "rejected"].includes(status)) {
      return sendError(res, 400, "Status must be approved or rejected.");
    }

    const cleanReason = typeof reason === "string" ? reason.trim() : "";

    if (cleanReason.length > 1000) {
      return sendError(
        res,
        400,
        "Decision reason cannot exceed 1000 characters."
      );
    }

    const collegeId = college(req);
    const otherClaimReason = "Another claim for this item was approved.";

    let outcome = "success";
    let otherClaimants = [];
    let approvedClaimantId = null;

    await session.withTransaction(async () => {
      const claim = await Claim.findOne({
        _id: claimId,
        college: collegeId,
        status: { $in: ["pending", "under_review"] },
      }).session(session);

      if (!claim) {
        outcome = "claim_not_found";
        return;
      }

      // Reject approval if the associated report is no longer claimable.
      if (status === "approved") {
        const report = await Report.findOneAndUpdate(
          {
            _id: claim.report,
            college: collegeId,
            type: "found",
            status: "published",
          },
          {
            $set: {
              status: "resolved",
              resolvedAt: new Date(),
            },
          },
          {
            new: true,
            session,
            runValidators: true,
          }
        );

        if (!report) {
          outcome = "report_unavailable";
          return;
        }

        // Find other active claimants before closing their claims.
        const competingClaims = await Claim.find({
          report: claim.report,
          college: collegeId,
          _id: { $ne: claim._id },
          status: { $in: ["pending", "under_review"] },
        })
          .select("claimedBy")
          .session(session)
          .lean();

        otherClaimants = competingClaims.map((item) =>
          item.claimedBy.toString()
        );

        // Close the selected claim.
        const updatedClaim = await Claim.updateOne(
          {
            _id: claim._id,
            status: { $in: ["pending", "under_review"] },
          },
          {
            $set: {
              status: "approved",
              reviewedBy: req.user.id,
              reviewedAt: new Date(),
              decisionReason: cleanReason,
            },
          },
          { session, runValidators: true }
        );

        if (updatedClaim.modifiedCount !== 1) {
          throw new Error("Claim approval failed.");
        }

        approvedClaimantId = claim.claimedBy.toString();

        // Reject all competing active claims.
        await Claim.updateMany(
          {
            report: claim.report,
            college: collegeId,
            _id: { $ne: claim._id },
            status: { $in: ["pending", "under_review"] },
          },
          {
            $set: {
              status: "rejected",
              reviewedBy: req.user.id,
              reviewedAt: new Date(),
              decisionReason: otherClaimReason,
            },
          },
          { session, runValidators: true }
        );
      } else {
        // Reject only the selected claim.
        const updatedClaim = await Claim.updateOne(
          {
            _id: claim._id,
            status: { $in: ["pending", "under_review"] },
          },
          {
            $set: {
              status: "rejected",
              reviewedBy: req.user.id,
              reviewedAt: new Date(),
              decisionReason: cleanReason,
            },
          },
          { session, runValidators: true }
        );

        if (updatedClaim.modifiedCount !== 1) {
          throw new Error("Claim rejection failed.");
        }

        approvedClaimantId = claim.claimedBy.toString();
      }
    });

    if (outcome === "claim_not_found") {
      return sendError(res, 404, "Pending claim not found in your college.");
    }

    if (outcome === "report_unavailable") {
      return sendError(
        res,
        409,
        "This report is no longer available for claims."
      );
    }

    // Send notifications after the transaction commits.
    if (status === "approved") {
      await createNotification({
        recipient: approvedClaimantId,
        college: collegeId,
        type: "claim_approved",
        title: "Claim Approved",
        message: "Your claim has been approved.",
        relatedClaim: claimId,
      });

      for (const recipient of otherClaimants) {
        await createNotification({
          recipient,
          college: collegeId,
          type: "claim_rejected",
          title: "Claim Rejected",
          message: otherClaimReason,
          relatedClaim: undefined,
        });
      }
    } else {
      await createNotification({
        recipient: approvedClaimantId,
        college: collegeId,
        type: "claim_rejected",
        title: "Claim Rejected",
        message: cleanReason || "Claim rejected.",
        relatedClaim: claimId,
      });
    }

    const updatedClaim = await Claim.findById(claimId)
      .populate("claimedBy", "name registrationNumber")
      .populate("report", "title type location status");

    return res.status(200).json({
      success: true,
      message: `Claim ${status}.`,
      claim: updatedClaim,
    });
  } catch (error) {
    return fail(res, error, "Failed to update claim.");
  } finally {
    await session.endSession();
  }
};

// ---------- Matches ----------

// GET /api/admin/matches
export const getMatches = async (req, res) => {
  try {
    const matches = await Match.find({ college: college(req) })
      .populate("lostReport", "title location")
      .populate("foundReport", "title location")
      .sort({ score: -1 })
      .lean();

    return res.status(200).json({ success: true, count: matches.length, matches });
  } catch (error) {
    return fail(res, error, "Failed to fetch matches.");
  }
};

// PATCH /api/admin/matches/:matchId/status   body: { status }
export const updateMatchStatus = async (req, res) => {
  try {
    const { matchId } = req.params;
    const { status } = req.body;

    if (!isValidId(matchId)) {
      return sendError(res, 400, "Invalid match ID.");
    }

    if (!["Reviewed", "Rejected"].includes(status)) {
      return sendError(res, 400, "Status must be Reviewed or Rejected.");
    }

    const match = await Match.findOneAndUpdate(
      { _id: matchId, college: college(req), status: "Suggested" },
      { $set: { status, reviewedBy: req.user.id } },
      { new: true }
    )
      .populate("lostReport", "title location")
      .populate("foundReport", "title location");

    if (!match) {
      return sendError(res, 404, "Suggested match not found.");
    }

    return res
      .status(200)
      .json({ success: true, message: `Match ${status.toLowerCase()}.`, match });
  } catch (error) {
    return fail(res, error, "Failed to update match.");
  }
};