import Notification from "../models/Notification.js";

export const createNotification = async ({
  recipient,
  college,
  type,
  title,
  message,
  relatedReport = null,
  relatedClaim = null,
}) => {
  try {
    return await Notification.create({
      recipient,
      college,
      type,
      title,
      message,
      relatedReport,
      relatedClaim,
    });
  } catch (error) {
    console.error(
      "Notification error:",
      error.message
    );
  }
};