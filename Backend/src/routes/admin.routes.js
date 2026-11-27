import express from "express";

import {
  getDashboardStats,
  getReports,
  updateReportStatus,
  getStudents,
  updateStudentStatus,
  importRoster,
  bulkUpdateStudents,
  getSettings,
  updateSettings,
  getClaims,
  updateClaimStatus,
  getMatches,
  updateMatchStatus,
} from "../controllers/admin.controller.js";

import { protect } from "../middlewares/auth.middleware.js";
import { allowRoles } from "../middlewares/role.middleware.js";

const router = express.Router();

// Every admin route requires login and the admin role.
router.use(protect, allowRoles("admin"));

router.get("/dashboard", getDashboardStats);

router.get("/reports", getReports);
router.patch("/reports/:reportId/status", updateReportStatus);

router.get("/students", getStudents);
router.patch("/students/:studentId/status", updateStudentStatus);

router.get("/claims", getClaims);
router.patch("/claims/:claimId/status", updateClaimStatus);

router.get("/matches", getMatches);
router.patch("/matches/:matchId/status", updateMatchStatus);

router.get("/students", getStudents);
router.post("/students/import", importRoster);
router.patch("/students/bulk-status", bulkUpdateStudents);
router.patch("/students/:studentId/status", updateStudentStatus);

router.get("/settings", getSettings);
router.patch("/settings", updateSettings);
export default router;