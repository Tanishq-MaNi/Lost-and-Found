import { Router } from "express";

import {
  createReport,
  getReports,
  getMyReports,
  getMyReportStats,
  getReportById,
  updateReport,
  deleteMyReport,
  resolveReport,
} from "../controllers/report.controller.js";

import { protect } from "../middlewares/auth.middleware.js";

const router = Router();

router.use(protect);

router.post("/", createReport);
router.get("/", getReports);

// Fixed paths first, then /:reportId
router.get("/my", getMyReports);
router.get("/my/stats", getMyReportStats);

router.get("/:reportId", getReportById);
router.patch("/:reportId", updateReport);
router.patch("/:reportId/resolve", resolveReport);
router.delete("/:reportId", deleteMyReport);

export default router;