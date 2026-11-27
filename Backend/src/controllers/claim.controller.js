import Claim from "../models/Claim.js";
import Report from "../models/Report.js";
import { createNotification } from "../services/notification.service.js";
import { isValidId, sendError } from "../utils/helpers.js";

// POST /api/claims
export const createClaim = async (req, res) => {
  try {
    const { reportId, message, proofDescription } = req.body;

    if (!isValidId(reportId)) {
      return sendError(res, 400, "Invalid report ID.");
    }

    const cleanMessage =
      typeof message === "string" ? message.trim() : "";

    const cleanProofDescription =
      typeof proofDescription === "string"
        ? proofDescription.trim()
        : "";

    if (!cleanMessage || !cleanProofDescription) {
      return sendError(
        res,
        400,
        "A message and proof description are required."
      );
    }

    if (cleanMessage.length > 1500) {
      return sendError(
        res,
        400,
        "Message cannot exceed 1500 characters."
      );
    }

    if (cleanProofDescription.length > 2000) {
      return sendError(
        res,
        400,
        "Proof description cannot exceed 2000 characters."
      );
    }

    // Only published "found" items in the student's own college.
    const report = await Report.findOne({
      _id: reportId,
      college: req.user.collegeId,
      type: "found",
      status: "published",
    });

    if (!report) {
      return sendError(res, 404, "Published found item not found.");
    }

    if (String(report.reportedBy) === req.user.id) {
      return sendError(res, 400, "You cannot claim an item you reported.");
    }

    const claim = await Claim.create({
      report: report._id,
      college: req.user.collegeId,
      claimedBy: req.user.id,
      message: cleanMessage,
      proofDescription: cleanProofDescription,
    });

    await createNotification({
      recipient: report.reportedBy,
      college: report.college,
      type: "claim_received",
      title: "New Claim",
      message: "Someone submitted a claim.",
      relatedClaim: claim._id,
    });
    return res.status(201).json({
      success: true,
      message: "Claim submitted. An admin will review it.",
      claim,
    });
  } catch (error) {
    // The partial unique index blocks duplicate active claims.
    if (error.code === 11000) {
      return sendError(res, 409, "You already have an active claim for this item.");
    }
    if (error.name === "ValidationError") {
      return sendError(res, 400, error.message);
    }

    console.error("Create claim error:", error.message);
    return sendError(res, 500, "Failed to submit claim.");
  }
};

// GET /api/claims/my-claims
export const getMyClaims = async (req, res) => {
  try {
    const claims = await Claim.find({
      claimedBy: req.user.id,
      college: req.user.collegeId,
    })
      .populate("report", "title type location status")
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({ success: true, count: claims.length, claims });
  } catch (error) {
    console.error("Get my claims error:", error.message);
    return sendError(res, 500, "Failed to fetch your claims.");
  }
};

// PATCH /api/claims/:claimId/withdraw
export const withdrawClaim = async (req, res) => {
  try {
    const { claimId } = req.params;

    if (!isValidId(claimId)) {
      return sendError(res, 400, "Invalid claim ID.");
    }

    const claim = await Claim.findOneAndUpdate(
      {
        _id: claimId,
        claimedBy: req.user.id,
        college: req.user.collegeId,
        status: { $in: ["pending", "under_review"] },
      },
      {
        $set: {
          status: "withdrawn",
        },
      },
      {
        new: true,
        runValidators: true,
      }
    )
      .populate("report", "title type location status")
      .lean();

    if (!claim) {
      return sendError(
        res,
        404,
        "Active claim not found or it cannot be withdrawn."
      );
    }

    return res.status(200).json({
      success: true,
      message: "Claim withdrawn successfully.",
      claim,
    });
  } catch (error) {
    console.error("Withdraw claim error:", error.message);
    return sendError(res, 500, "Failed to withdraw claim.");
  }
};

// GET /api/claims/:claimId
export const getClaimById = async (req, res) => {
  try {
    const { claimId } = req.params;

    if (!isValidId(claimId)) {
      return sendError(res, 400, "Invalid claim ID.");
    }

    const filter = { _id: claimId, college: req.user.collegeId };

    if (req.user.role === "student") {
      filter.claimedBy = req.user.id;
    }

    const claim = await Claim.findOne(filter)
      .populate("report", "title type location status")
      .populate("claimedBy", "name registrationNumber")
      .lean();

    if (!claim) {
      return sendError(res, 404, "Claim not found.");
    }

    return res.status(200).json({ success: true, claim });
  } catch (error) {
    console.error("Get claim error:", error.message);
    return sendError(res, 500, "Failed to fetch claim.");
  }
};