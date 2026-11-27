import express from "express";

import {
  getUserProfile,
  updateUserProfile,
  getMyMatches,
} from "../controllers/user.controller.js";

import { protect } from "../middlewares/auth.middleware.js";
import { allowRoles } from "../middlewares/role.middleware.js";

const router = express.Router();

router.use(protect);

router.get("/profile", getUserProfile);
router.patch("/profile", updateUserProfile);
router.get("/matches", allowRoles("student"), getMyMatches);

export default router;