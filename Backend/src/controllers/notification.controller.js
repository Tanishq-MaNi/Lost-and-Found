import Notification from "../models/Notification.js";
import { sendError } from "../utils/helpers.js";

export const getNotifications = async (req, res) => {

  try {
    const notifications = await Notification.find({
      recipient: req.user.id,
    })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    const unreadCount = notifications.filter(
      (n) => !n.isRead
    ).length;

    return res.status(200).json({
      success: true,
      unreadCount,
      notifications,
    });
  } catch (error) {
    console.error(error);
    return sendError(res, 500, "Failed to fetch notifications.");
  }
};

export const markNotificationRead = async (req, res) => {
  try {
    const { notificationId } = req.params;

    const notification = await Notification.findOneAndUpdate(
      {
        _id: notificationId,
        recipient: req.user.id,
      },
      {
        $set: {
          isRead: true,
          readAt: new Date(),
        },
      },
      { new: true }
    );

    if (!notification) {
      return sendError(res, 404, "Notification not found.");
    }

    return res.status(200).json({
      success: true,
      notification,
    });
  } catch (error) {
    return sendError(res, 500, "Failed to update notification.");
  }
};

export const markAllNotificationsRead = async (req, res) => {
  try {
    await Notification.updateMany(
      {
        recipient: req.user.id,
        isRead: false,
      },
      {
        $set: {
          isRead: true,
          readAt: new Date(),
        },
      }
    );

    return res.status(200).json({
      success: true,
      message: "All notifications marked as read.",
    });
  } catch (error) {
    return sendError(res, 500, "Failed to update notifications.");
  }
};