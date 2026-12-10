const express = require("express");
const {
  getMyFeedback,
  getSubmissionFeedback,
  upsertSubmissionFeedback
} = require("../controllers/feedbackController");
const {
  protect,
  authorizeRoles
} = require("../middleware/authMiddleware");

const router = express.Router();

// Student views feedback for their own submissions
router.get("/my", protect, authorizeRoles("student"), getMyFeedback);

// Student (own submission) or owning instructor views feedback for a submission
router.get("/submission/:submissionId", protect, getSubmissionFeedback);

// Owning instructor creates or edits feedback for a submission
router.post(
  "/submission/:submissionId",
  protect,
  authorizeRoles("instructor"),
  upsertSubmissionFeedback
);
router.put(
  "/submission/:submissionId",
  protect,
  authorizeRoles("instructor"),
  upsertSubmissionFeedback
);
router.patch(
  "/submission/:submissionId",
  protect,
  authorizeRoles("instructor"),
  upsertSubmissionFeedback
);

module.exports = router;
