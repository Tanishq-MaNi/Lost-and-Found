
import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema(
  {
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    college: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "College",
      required: true,
      index: true,
    },

    type: {
      type: String,
      enum: [
        "report_submitted",
        "report_published",
        "report_rejected",
        "claim_received",
        "claim_approved",
        "claim_rejected",
        "report_resolved",
        "claim_status_updated",
        "student_verified",
        "student_verification_rejected",
        "system",
      ],
      required: true,
    },

    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },

    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },

    relatedReport: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Report",
      default: null,
    },

    relatedClaim: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Claim",
      default: null,
    },

    isRead: {
      type: Boolean,
      default: false,
      index: true
    },

    readAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

// Fetch a recipient's unread and recent notifications efficiently.
notificationSchema.index({
  recipient: 1,
  isRead: 1,
  createdAt: -1,
});

// Useful for college admin notification queries.
notificationSchema.index({
  college: 1,
  createdAt: -1,
});

export default mongoose.model("Notification", notificationSchema);
