import mongoose from "mongoose";

import Report from "../models/Report.js";
import User from "../models/User.js";
import { createNotification } from "../services/notification.service.js";
import { isValidId, sendError, escapeRegex } from "../utils/helpers.js";

const CATEGORIES = [
  "electronics",
  "documents",
  "accessories",
  "bags",
  "clothing",
  "keys",
  "books",
  "other",
];

const handleError = (res, error, fallback) => {
  if (error.name === "ValidationError") {
    return sendError(res, 400, error.message);
  }
  console.error(fallback, error.message);
  return sendError(res, 500, fallback);
};

// POST /api/reports
/*
export const createReport = async (req, res) => {
  try {
    const {
      title,
      description,
      type,
      category,
      location,
      incidentDate,
      contactInfo,
    } = req.body;

    if (
      !title?.trim() ||
      !description?.trim() ||
      !["lost", "found"].includes(type) ||
      !location?.trim() ||
      !incidentDate
    ) {
      return sendError(
        res,
        400,
        "Title, description, type, location and date are required."
      );
    }

    const date = new Date(incidentDate);
    if (Number.isNaN(date.getTime())) {
      return sendError(res, 400, "Invalid date.");
    }
    if (date > new Date()) {
      return sendError(res, 400, "Date cannot be in the future.");
    }

    const report = await Report.create({
      college: req.user.collegeId,
      reportedBy: req.user.id,
      type,
      title: title.trim(),
      description: description.trim(),
      category: CATEGORIES.includes(category) ? category : "other",
      location: location.trim(),
      incidentDate: date,
      contactInfo: contactInfo?.trim() || "",
      // status is never taken from the client; it starts as "pending".
    });

    const admins = await User.find({
      college: req.user.collegeId,
      role: "admin",
    });

    await Promise.all(
      admins.map(admin =>
        createNotification({
          recipient: admin._id,
          college: req.user.collegeId,
          type: "report_submitted",
          title: "New Report Submitted",
          message: `${report.title} requires review.`,
          relatedReport: report._id,
        })
      )
    );
    return res.status(201).json({
      success: true,
      message: "Report submitted for verification.",
      report,
    });
  } catch (error) {
    return handleError(res, error, "Failed to create report.");
  }
};
*/
export const createReport = async (req, res) => {
  try {
    const {
      title,
      description,
      type,
      category,
      location,
      incidentDate,
      contactInfo,
    } = req.body;

    // Validate required fields and their types.
    if (
      typeof title !== "string" ||
      typeof description !== "string" ||
      typeof location !== "string" ||
      typeof incidentDate !== "string" ||
      !["lost", "found"].includes(type)
    ) {
      return sendError(
        res,
        400,
        "Valid title, description, type, location and incident date are required."
      );
    }

    const cleanTitle = title.trim();
    const cleanDescription = description.trim();
    const cleanLocation = location.trim();

    if (!cleanTitle || !cleanDescription || !cleanLocation) {
      return sendError(
        res,
        400,
        "Title, description and location cannot be empty."
      );
    }

    if (cleanTitle.length > 100) {
      return sendError(res, 400, "Title cannot exceed 100 characters.");
    }

    if (cleanDescription.length > 2000) {
      return sendError(
        res,
        400,
        "Description cannot exceed 2000 characters."
      );
    }

    if (
      contactInfo !== undefined &&
      contactInfo !== null &&
      typeof contactInfo !== "string"
    ) {
      return sendError(res, 400, "Contact information must be text.");
    }

    const cleanContactInfo = contactInfo?.trim() || "";

    const date = new Date(incidentDate);

    if (Number.isNaN(date.getTime())) {
      return sendError(res, 400, "Invalid incident date.");
    }

    if (date > new Date()) {
      return sendError(res, 400, "Incident date cannot be in the future.");
    }

    if (category !== undefined && !CATEGORIES.includes(category)) {
      return sendError(res, 400, "Invalid report category.");
    }

    const report = await Report.create({
      college: req.user.collegeId,
      reportedBy: req.user.id,
      type,
      title: cleanTitle,
      description: cleanDescription,
      category: category || "other",
      location: cleanLocation,
      incidentDate: date,
      contactInfo: cleanContactInfo,
    });

    const admins = await User.find({
      college: req.user.collegeId,
      role: "admin",
    }).select("_id");

    await Promise.all(
      admins.map((admin) =>
        createNotification({
          recipient: admin._id,
          college: req.user.collegeId,
          type: "report_submitted",
          title: "New Report Submitted",
          message: `${report.title} requires review.`,
          relatedReport: report._id,
        })
      )
    );

    return res.status(201).json({
      success: true,
      message: "Report submitted for verification.",
      report,
    });
  } catch (error) {
    return handleError(res, error, "Failed to create report.");
  }
};

// GET /api/reports  (published reports in the user's college)
/*
export const getReports = async (req, res) => {
  try {
    const { type, category, search, page = 1, limit = 10 } = req.query;

    const filter = { college: req.user.collegeId, status: "published" };

    if (type) {
      if (!["lost", "found"].includes(type)) {
        return sendError(res, 400, "Invalid report type.");
      }
      filter.type = type;
    }

    if (category) filter.category = category;

    if (search) {
      const pattern = { $regex: escapeRegex(search), $options: "i" };
      filter.$or = [
        { title: pattern },
        { description: pattern },
        { location: pattern },
      ];
    }

    const pageNumber = Math.max(1, Number(page) || 1);
    const pageSize = Math.min(50, Math.max(1, Number(limit) || 10));

    const [reports, total] = await Promise.all([
      Report.find(filter)
        .sort({ createdAt: -1 })
        .skip((pageNumber - 1) * pageSize)
        .limit(pageSize)
        .lean(),
      Report.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      reports,
      pagination: {
        total,
        page: pageNumber,
        limit: pageSize,
        totalPages: Math.ceil(total / pageSize),
      },
    });
  } catch (error) {
    return handleError(res, error, "Failed to fetch reports.");
  }
};
*/
export const getReports = async (req, res) => {
  try {
    const {
      type,
      category,
      search,
      page = "1",
      limit = "10",
    } = req.query;

    const filter = {
      college: req.user.collegeId,
      status: "published",
    };

    if (type !== undefined) {
      if (!["lost", "found"].includes(type)) {
        return sendError(res, 400, "Invalid report type.");
      }
      filter.type = type;
    }

    if (category !== undefined) {
      if (!CATEGORIES.includes(category)) {
        return sendError(res, 400, "Invalid report category.");
      }
      filter.category = category;
    }

    if (search !== undefined) {
      if (typeof search !== "string" || search.trim().length > 100) {
        return sendError(res, 400, "Invalid search query.");
      }

      const cleanSearch = search.trim();

      if (cleanSearch) {
        const pattern = {
          $regex: escapeRegex(cleanSearch),
          $options: "i",
        };

        filter.$or = [
          { title: pattern },
          { description: pattern },
          { location: pattern },
        ];
      }
    }

    const pageNumber = Number(page);
    const pageSize = Number(limit);

    if (
      !Number.isSafeInteger(pageNumber) ||
      pageNumber < 1 ||
      !Number.isSafeInteger(pageSize) ||
      pageSize < 1 ||
      pageSize > 50
    ) {
      return sendError(
        res,
        400,
        "Page must be a positive integer and limit must be between 1 and 50."
      );
    }

    const [reports, total] = await Promise.all([
      Report.find(filter)
        .sort({ createdAt: -1 })
        .skip((pageNumber - 1) * pageSize)
        .limit(pageSize)
        .lean(),

      Report.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      reports,
      pagination: {
        total,
        page: pageNumber,
        limit: pageSize,
        totalPages: Math.ceil(total / pageSize),
      },
    });
  } catch (error) {
    return handleError(res, error, "Failed to fetch reports.");
  }
};

// GET /api/reports/my
export const getMyReports = async (req, res) => {
  try {
    const reports = await Report.find({
      college: req.user.collegeId,
      reportedBy: req.user.id,
    })
      .sort({ createdAt: -1 })
      .lean();

    return res
      .status(200)
      .json({ success: true, count: reports.length, reports });
  } catch (error) {
    return handleError(res, error, "Failed to fetch your reports.");
  }
};

// GET /api/reports/my/stats
export const getMyReportStats = async (req, res) => {
  try {
    const rows = await Report.aggregate([
      {
        $match: {
          college: new mongoose.Types.ObjectId(req.user.collegeId),
          reportedBy: new mongoose.Types.ObjectId(req.user.id),
        },
      },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]);

    const stats = {
      total: 0,
      pending: 0,
      published: 0,
      rejected: 0,
      resolved: 0,
      archived: 0,
    };

    for (const row of rows) {
      stats[row._id] = row.count;
      stats.total += row.count;
    }

    return res.status(200).json({ success: true, stats });
  } catch (error) {
    return handleError(res, error, "Failed to fetch report statistics.");
  }
};

// GET /api/reports/:reportId
/*
export const getReportById = async (req, res) => {
  try {
    const { reportId } = req.params;

    if (!isValidId(reportId)) {
      return sendError(res, 400, "Invalid report ID.");
    }

    const filter = { _id: reportId, college: req.user.collegeId };

    // Students see published reports and their own; admins see all.
    if (req.user.role !== "admin") {
      filter.$or = [{ status: "published" }, { reportedBy: req.user.id }];
    }

    const report = await Report.findOne(filter).lean();

    if (!report) {
      return sendError(res, 404, "Report not found.");
    }

    return res.status(200).json({ success: true, report });
  } catch (error) {
    return handleError(res, error, "Failed to fetch report.");
  }
};
*/
export const getReportById = async (req, res) => {
  try {
    const { reportId } = req.params;

    if (!isValidId(reportId)) {
      return sendError(res, 400, "Invalid report ID.");
    }

    const filter = {
      _id: reportId,
      college: req.user.collegeId,
    };

    // Admins can review all reports in their own college.
    if (req.user.role === "student") {
      filter.$or = [
        { status: "published" },
        { reportedBy: req.user.id },
      ];
    }

    const report = await Report.findOne(filter)
      .populate("reportedBy", "name registrationNumber")
      .populate("reviewedBy", "name")
      .lean();

    if (!report) {
      return sendError(res, 404, "Report not found.");
    }

    return res.status(200).json({
      success: true,
      report,
    });
  } catch (error) {
    return handleError(res, error, "Failed to fetch report.");
  }
};

// PATCH /api/reports/:reportId  (own pending or rejected report)
/*
export const updateReport = async (req, res) => {
  try {
    const { reportId } = req.params;

    if (!isValidId(reportId)) {
      return sendError(res, 400, "Invalid report ID.");
    }

    const report = await Report.findOne({
      _id: reportId,
      college: req.user.collegeId,
      reportedBy: req.user.id,
      status: { $in: ["pending", "rejected"] },
    });

    if (!report) {
      return sendError(
        res,
        404,
        "Editable report not found. Only your pending or rejected reports can be edited."
      );
    }

    for (const field of ["title", "description", "location", "contactInfo"]) {
      if (req.body[field] !== undefined) {
        if (typeof req.body[field] !== "string") {
          return sendError(res, 400, `Invalid ${field}.`);
        }
        report[field] = req.body[field].trim();
      }
    }

    if (req.body.type !== undefined) {
      if (!["lost", "found"].includes(req.body.type)) {
        return sendError(res, 400, "Invalid report type.");
      }
      report.type = req.body.type;
    }

    if (req.body.category !== undefined) {
      report.category = CATEGORIES.includes(req.body.category)
        ? req.body.category
        : "other";
    }

    if (req.body.incidentDate !== undefined) {
      const date = new Date(req.body.incidentDate);
      if (Number.isNaN(date.getTime()) || date > new Date()) {
        return sendError(res, 400, "Invalid date.");
      }
      report.incidentDate = date;
    }

    // An edited report goes back for review.
    report.status = "pending";
    report.moderationNote = "";

    await report.save();

    return res.status(200).json({
      success: true,
      message: "Report updated and submitted for review.",
      report,
    });
  } catch (error) {
    return handleError(res, error, "Failed to update report.");
  }
};
*/
export const updateReport = async (req, res) => {
  try {
    const { reportId } = req.params;

    if (!isValidId(reportId)) {
      return sendError(res, 400, "Invalid report ID.");
    }

    const report = await Report.findOne({
      _id: reportId,
      college: req.user.collegeId,
      reportedBy: req.user.id,
      status: { $in: ["pending", "rejected"] },
    });

    if (!report) {
      return sendError(
        res,
        404,
        "Editable report not found. Only your pending or rejected reports can be edited."
      );
    }

    const allowedFields = [
      "title",
      "description",
      "location",
      "contactInfo",
      "type",
      "category",
      "incidentDate",
    ];

    const hasChanges = allowedFields.some(
      (field) => req.body[field] !== undefined
    );

    if (!hasChanges) {
      return sendError(res, 400, "No valid report fields provided.");
    }

    // Validate and update text fields.
    const textLimits = {
      title: 100,
      description: 2000,
    };

    for (const field of [
      "title",
      "description",
      "location",
      "contactInfo",
    ]) {
      if (req.body[field] !== undefined) {
        if (typeof req.body[field] !== "string") {
          return sendError(res, 400, `Invalid ${field}.`);
        }

        const value = req.body[field].trim();

        if (
          ["title", "description", "location"].includes(field) &&
          !value
        ) {
          return sendError(res, 400, `${field} cannot be empty.`);
        }

        if (textLimits[field] && value.length > textLimits[field]) {
          return sendError(
            res,
            400,
            `${field} cannot exceed ${textLimits[field]} characters.`
          );
        }

        report[field] = value;
      }
    }

    if (req.body.type !== undefined) {
      if (!["lost", "found"].includes(req.body.type)) {
        return sendError(res, 400, "Invalid report type.");
      }

      report.type = req.body.type;
    }

    if (req.body.category !== undefined) {
      if (!CATEGORIES.includes(req.body.category)) {
        return sendError(res, 400, "Invalid report category.");
      }

      report.category = req.body.category;
    }

    if (req.body.incidentDate !== undefined) {
      if (typeof req.body.incidentDate !== "string") {
        return sendError(res, 400, "Invalid incident date.");
      }

      const date = new Date(req.body.incidentDate);

      if (Number.isNaN(date.getTime()) || date > new Date()) {
        return sendError(res, 400, "Invalid incident date.");
      }

      report.incidentDate = date;
    }

    // Every successful edit must go through admin review again.
    report.status = "pending";
    report.moderationNote = "";
    report.reviewedBy = null;
    report.reviewedAt = null;

    await report.save();

    return res.status(200).json({
      success: true,
      message: "Report updated and submitted for review.",
      report,
    });
  } catch (error) {
    return handleError(res, error, "Failed to update report.");
  }
};

// DELETE /api/reports/:reportId  (own pending or rejected report)
/*
export const deleteMyReport = async (req, res) => {
  try {
    const { reportId } = req.params;

    if (!isValidId(reportId)) {
      return sendError(res, 400, "Invalid report ID.");
    }

    const report = await Report.findOneAndDelete({
      _id: reportId,
      college: req.user.collegeId,
      reportedBy: req.user.id,
      status: { $in: ["pending", "rejected"] },
    });

    if (!report) {
      return sendError(res, 404, "Deletable report not found.");
    }

    return res
      .status(200)
      .json({ success: true, message: "Report deleted successfully." });
  } catch (error) {
    return handleError(res, error, "Failed to delete report.");
  }
};
*/
export const deleteMyReport = async (req, res) => {
  try {
    const { reportId } = req.params;

    if (!isValidId(reportId)) {
      return sendError(res, 400, "Invalid report ID.");
    }

    const report = await Report.findOneAndUpdate(
      {
        _id: reportId,
        college: req.user.collegeId,
        reportedBy: req.user.id,
        status: { $in: ["pending", "rejected"] },
      },
      {
        $set: {
          status: "archived",
        },
      },
      {
        new: true,
        runValidators: true,
      }
    );

    if (!report) {
      return sendError(
        res,
        404,
        "Report not found or cannot be archived. Only your pending or rejected reports can be archived."
      );
    }

    return res.status(200).json({
      success: true,
      message: "Report archived successfully.",
      report,
    });
  } catch (error) {
    return handleError(res, error, "Failed to archive report.");
  }
};

// PATCH /api/reports/:reportId/resolve  (owner marks it returned)
/*
export const resolveReport = async (req, res) => {
  try {
    const { reportId } = req.params;

    if (!isValidId(reportId)) {
      return sendError(res, 400, "Invalid report ID.");
    }

    const report = await Report.findOneAndUpdate(
      {
        _id: reportId,
        college: req.user.collegeId,
        reportedBy: req.user.id,
        status: "published",
      },
      { $set: { status: "resolved", resolvedAt: new Date() } },
      { new: true }
    );

    if (!report) {
      return sendError(res, 404, "Published report not found.");
    }

    return res
      .status(200)
      .json({ success: true, message: "Item marked as returned.", report });
  } catch (error) {
    return handleError(res, error, "Failed to resolve report.");
  }
};
*/
export const resolveReport = async (req, res) => {
  try {
    const { reportId } = req.params;

    if (!isValidId(reportId)) {
      return sendError(res, 400, "Invalid report ID.");
    }

    const report = await Report.findOneAndUpdate(
      {
        _id: reportId,
        college: req.user.collegeId,
        reportedBy: req.user.id,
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
        runValidators: true,
      }
    );

    if (!report) {
      return sendError(
        res,
        404,
        "Published report not found or already resolved."
      );
    }

    // Notify college admins.
    const admins = await User.find({
      college: req.user.collegeId,
      role: "admin",
    }).select("_id");

    await Promise.all(
      admins.map((admin) =>
        createNotification({
          recipient: admin._id,
          college: req.user.collegeId,
          type: "report_resolved",
          title: "Item Marked as Returned",
          message: `The student marked "${report.title}" as resolved.`,
          relatedReport: report._id,
        })
      )
    );

    return res.status(200).json({
      success: true,
      message: "Item marked as returned.",
      report,
    });
  } catch (error) {
    return handleError(res, error, "Failed to resolve report.");
  }
};