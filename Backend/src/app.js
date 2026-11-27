import express from "express";
import cors from "cors";

import authRoutes from "./routes/auth.routes.js";
import adminRoutes from "./routes/admin.routes.js";
import userRoutes from "./routes/user.routes.js";
import reportRoutes from "./routes/report.routes.js";
import claimRoutes from "./routes/claim.routes.js";
import notificationRoutes from "./routes/notification.routes.js";


const app = express();

const allowedOrigin = (origin, callback) => {
  // No origin: tools like api.rest or curl.
  if (!origin) return callback(null, true);

  const isLocal =
    /^http:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+):5173$/.test(
      origin
    );

  callback(null, isLocal);
};
app.use(
  cors({
    origin: allowedOrigin,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

app.use(express.json({ limit: "2mb" }));

app.get("/", (req, res) => {
  res.send("Lost & Found API is running!");
});

app.use("/api/auth", authRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/users", userRoutes);
app.use("/api/reports", reportRoutes);
app.use("/api/claims", claimRoutes);
app.use("/api/notifications", notificationRoutes);

// Unknown routes return JSON instead of an HTML error page.
app.use((req, res) => {
  res.status(404).json({ success: false, message: "Route not found." });
});

export default app;