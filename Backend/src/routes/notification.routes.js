import express from "express";
import { protect } from "../middlewares/auth.middleware.js";

import {
  getNotifications,
  markNotificationRead,
  markAllNotificationsRead,
} from "../controllers/notification.controller.js";

const router = express.Router();

router.use(protect);

router.get("/", getNotifications);

router.patch(
  "/read-all",
  markAllNotificationsRead
);

router.patch(
  "/:notificationId/read",
  markNotificationRead
);

export default router;