import express from "express";

import {
  createClaim,
  getMyClaims,
  getClaimById,
  withdrawClaim,
} from "../controllers/claim.controller.js";

import { protect } from "../middlewares/auth.middleware.js";
import { allowRoles } from "../middlewares/role.middleware.js";

const router = express.Router();

router.use(protect);

router.post("/", allowRoles("student"), createClaim);
router.get("/my-claims", allowRoles("student"), getMyClaims);
router.patch("/:claimId/withdraw", allowRoles("student"), withdrawClaim);
router.get("/:claimId", getClaimById);

export default router;