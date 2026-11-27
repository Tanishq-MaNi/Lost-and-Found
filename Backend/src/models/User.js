import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    // Admins log in with email; students log in with registrationNumber.
    email: {
      type: String,
      lowercase: true,
      trim: true,
      default: null,
      required: function () {
        return this.role === "admin";
      },
    },

    passwordHash: {
      type: String,
      required: true,
      select: false,
    },

    role: {
      type: String,
      enum: ["student", "admin"],
      default: "student",
      required: true,
    },

    college: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "College",
      required: true,
    },

    registrationNumber: {
      type: String,
      trim: true,
      uppercase: true,
      default: null,
    },

    department: {
      type: String,
      trim: true,
      default: "",
    },

    verificationStatus: {
      type: String,
      enum: ["not_required", "pending", "verified", "rejected"],
      default: "pending",
    },

    verifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    verifiedAt: {
      type: Date,
      default: null,
    },

    isActive: {
      type: Boolean,
      default: true,
    },

    avatar: {
      type: String,
      default: "",
    },
  },
  { timestamps: true }
);

// Email is unique only when present.
userSchema.index(
  { email: 1 },
  {
    unique: true,
    partialFilterExpression: { email: { $type: "string" } },
    name: "unique_email_when_present",
  }
);

// Student registration numbers are unique within each college.
userSchema.index(
  { college: 1, registrationNumber: 1 },
  {
    unique: true,
    partialFilterExpression: {
      role: "student",
      registrationNumber: { $type: "string" },
    },
    name: "unique_student_registration_per_college",
  }
);

// One admin per college.
userSchema.index(
  { college: 1 },
  {
    unique: true,
    partialFilterExpression: { role: "admin" },
    name: "one_admin_per_college",
  }
);

export default mongoose.model("User", userSchema);