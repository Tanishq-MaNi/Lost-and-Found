import express from "express";

import {
  login,
  registerStudent,
  registerCollegeAdmin,
  getCurrentUser,
  logout,
} from "../controllers/auth.controller.js";

import { protect } from "../middlewares/auth.middleware.js";

const router = express.Router();

router.post("/login", login);
router.post("/register-student", registerStudent);
router.post("/register-admin", registerCollegeAdmin);

router.get("/me", protect, getCurrentUser);
router.post("/logout", protect, logout);

export default router;