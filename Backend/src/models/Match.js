
import mongoose from "mongoose";

const matchSchema = new mongoose.Schema(
  {
    college: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "College",
      required: true,
      index: true,
    },

    lostReport: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Report",
      required: true,
    },

    foundReport: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Report",
      required: true,
    },

    lostReportOwner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    foundReportOwner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    score: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },

    matchDetails: {
      categoryScore: {
        type: Number,
        default: 0,
        min: 0,
        max: 100,
      },
      descriptionScore: {
        type: Number,
        default: 0,
        min: 0,
        max: 100,
      },
      colorScore: {
        type: Number,
        default: 0,
        min: 0,
        max: 100,
      },
      locationScore: {
        type: Number,
        default: 0,
        min: 0,
        max: 100,
      },
      dateScore: {
        type: Number,
        default: 0,
        min: 0,
        max: 100,
      },
      featuresScore: {
        type: Number,
        default: 0,
        min: 0,
        max: 100,
      },
    },

    status: {
      type: String,
      enum: [
        "Suggested",
        "Reviewed",
        "Claimed",
        "Confirmed",
        "Rejected",
      ],
      default: "Suggested",
      index: true,
    },

    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Prevent duplicate match pairs
matchSchema.index(
  { lostReport: 1, foundReport: 1 },
  { unique: true }
);

// Efficiently fetch matches belonging to a student
matchSchema.index({
  college: 1,
  lostReportOwner: 1,
  status: 1,
});

matchSchema.index({
  college: 1,
  foundReportOwner: 1,
  status: 1,
});

const Match = mongoose.model("Match", matchSchema);

export default Match;
