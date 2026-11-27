import mongoose from "mongoose";

const rosterSchema = new mongoose.Schema(
  {
    college: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "College",
      required: true,
    },
    registrationNumber: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, lowercase: true, trim: true, default: "" },
    department: { type: String, trim: true, default: "" },

    // Set when the student activates their account.
    claimedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    claimedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

rosterSchema.index(
  { college: 1, registrationNumber: 1 },
  { unique: true }
);

export default mongoose.model("Roster", rosterSchema);