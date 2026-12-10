
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const connectDB = require("./config/db");

const authRoutes = require("./routes/authRoutes");
const assignmentRoutes = require("./routes/assignmentRoutes");
const submissionRoutes = require("./routes/submissionRoutes");
const settingsRoutes = require("./routes/settingsRoutes");
const feedbackRoutes = require("./routes/feedbackRoutes");

const {
  protect,
  authorizeRoles
} = require("./middleware/authMiddleware");

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json({ limit: "2mb" }));

// Root welcome route
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "PlagiGuard backend is running",
    health: "/api/health"
  });
});

// Health check
app.get("/api/health", (req, res) => {
  const payload = {
    success: true,
    message: "PlagiGuard backend is running"
  };

  if (process.env.NODE_ENV === "test") {
    payload.mode = "test";
    payload.database = mongoose.connection.name;
  }

  res.status(200).json(payload);
});

// API routes
app.use("/api/auth", authRoutes);
app.use("/api/assignments", assignmentRoutes);
app.use("/api/submissions", submissionRoutes);
app.use("/api/settings", settingsRoutes);
app.use("/api/feedback", feedbackRoutes);

// Protected test route
app.get("/api/protected", protect, (req, res) => {
  res.status(200).json({
    success: true,
    message: "You accessed a protected route successfully",
    user: req.user
  });
});

// Student-only test route
app.get(
  "/api/student/dashboard",
  protect,
  authorizeRoles("student"),
  (req, res) => {
    res.status(200).json({
      success: true,
      message: "Student dashboard accessed successfully",
      user: req.user
    });
  }
);

// Instructor-only test route
app.get(
  "/api/instructor/dashboard",
  protect,
  authorizeRoles("instructor"),
  (req, res) => {
    res.status(200).json({
      success: true,
      message: "Instructor dashboard accessed successfully",
      user: req.user
    });
  }
);

// Unknown routes
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "API route not found"
  });
});

// Global error handler
app.use((err, req, res, next) => {

  // Invalid JSON errors
  if (
    err instanceof SyntaxError &&
    err.status === 400 &&
    "body" in err
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid JSON payload received"
    });
  }

  // File upload errors
  if (err.name === "MulterError") {
    const statusCode =
      err.code === "LIMIT_FILE_SIZE" ? 413 : 400;

    const message =
      err.code === "LIMIT_FILE_SIZE"
        ? "File size cannot exceed 10 MB."
        : "File upload failed. Please check your uploaded file.";

    return res.status(statusCode).json({
      success: false,
      message
    });
  }

  // Other errors
  console.error("Unhandled server error:", err.message);

  const statusCode = err.statusCode || err.status || 500;

  return res.status(statusCode).json({
    success: false,
    message: err.expose
      ? err.message
      : "An unexpected server error occurred"
  });
});

// Start server after connecting to MongoDB
async function startServer() {
  try {
    await connectDB();

    app.listen(PORT, () => {
      console.log(
        `PlagiGuard backend running at http://localhost:${PORT}`
      );
    });
  } catch (error) {
    console.error("Server startup failed:", error.message);
    process.exit(1);
  }
}

startServer();
