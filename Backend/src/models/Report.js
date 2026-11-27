import mongoose from "mongoose";

const reportSchema = new mongoose.Schema(
  {
    college: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "College",
      required: true,
      index: true,
    },

    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    type: {
      type: String,
      enum: ["lost", "found"],
      required: true,
    },

    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    description: {
      type: String,
      required: true,
      maxlength: 2000,
    },

    category: {
      type: String,
      enum: [
        "electronics",
        "documents",
        "accessories",
        "bags",
        "clothing",
        "keys",
        "books",
        "other",
      ],
      default: "other",
    },

    images: [
      {
        url: {
          type: String,
          required: true,
        },
        publicId: {
          type: String,
          default: "",
        },
      },
    ],

    location: {
      type: String,
      required: true,
    },

    incidentDate: {
      type: Date,
      required: true,
    },

    contactInfo: {
      type: String,
      default: "",
    },

    status: {
      type: String,
      enum: [
        "pending",
        "published",
        "rejected",
        "resolved",
        "archived",
      ],
      default: "pending",
    },

    moderationNote: {
      type: String,
      default: "",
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

    resolvedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

// Filter reports by college, status, type, and creation date
reportSchema.index({
  college: 1,
  status: 1,
  type: 1,
  createdAt: -1,
});

// Filter reports by college and category
reportSchema.index({
  college: 1,
  category: 1,
});

export default mongoose.model("Report", reportSchema);