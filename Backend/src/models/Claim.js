import mongoose from "mongoose";

const claimSchema = new mongoose.Schema(
  {
    report: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Report",
      required: true,
      index: true,
    },

    college: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "College",
      required: true,
      index: true,
    },

    claimedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1500,
    },

    proofDescription: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2000,
    },

    proofImages: {
      type: [
        {
          url: {
            type: String,
            required: true,
            trim: true,
          },
          publicId: {
            type: String,
            default: "",
          },
        },
      ],
      default: [],
      validate: {
        validator: (images) => images.length <= 5,
        message: "A maximum of 5 proof images is allowed.",
      },
    },

    status: {
      type: String,
      enum: [
        "pending",
        "under_review",
        "approved",
        "rejected",
        "withdrawn",
      ],
      default: "pending",
      index: true,
    },

    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    reviewedAt: {
      type: Date,
      default: null,
    },

    decisionReason: {
      type: String,
      default: "",
      maxlength: 1000,
      trim: true,
    },
  },
  { timestamps: true }
);

// Prevent duplicate active claims by the same student.
// A rejected or withdrawn claim can be submitted again.
claimSchema.index(
  { report: 1, claimedBy: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: { $in: ["pending", "under_review", "approved"] },
    },
  }
);

// Efficiently retrieve claims for a college's admin panel.
claimSchema.index({
  college: 1,
  status: 1,
  createdAt: -1,
});

export default mongoose.model("Claim", claimSchema);
