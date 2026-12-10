const express = require("express");
const mongoose = require("mongoose");
const upload = require("../services/upload/uploadMiddleware");
const processUploadedFile = require("../services/upload/processUploadedFile");
const {
  createSubmission,
  getMySubmissions,
  getSubmissionReports,
  gradeSubmission,
  updateSubmission
} = require("../controllers/submissionController");
const {
  protect,
  authorizeRoles
} = require("../middleware/authMiddleware");
const Assignment = require("../models/Assignment");
const Submission = require("../models/Submission");
const Feedback = require("../models/Feedback");
const {
  attachFeedbackToSubmissions,
  resolveFeedbackStatus
} = require("../controllers/feedbackController");
const {
  analyzeSubmission,
  getPairwiseComparisons
} = require("../services/similarityService");

const router = express.Router();

// Student submits an assignment
router.post(
  "/",
  protect,
  authorizeRoles("student"),
  upload.single("file"),
  processUploadedFile,
  createSubmission
);

// Student views their own submissions
router.get(
  "/my",
  protect,
  authorizeRoles("student"),
  getMySubmissions
);

// Instructor views submission reports
router.get(
  "/reports",
  protect,
  authorizeRoles("instructor"),
  getSubmissionReports
);

// Instructor views pairwise similarity reports
router.get(
  "/reports/pairwise",
  protect,
  authorizeRoles("instructor"),
  async (req, res) => {
    try {
      const myAssignments = await Assignment.find({ createdBy: req.user.id }).select("_id").lean();
      const assignmentIds = myAssignments.map(a => a._id);
      const comparisons = await getPairwiseComparisons(assignmentIds);

      return res.status(200).json({
        success: true,
        count: comparisons.length,
        comparisons
      });
    } catch (error) {
      console.error("Pairwise similarity report failed:", error.message);
      return res.status(500).json({
        success: false,
        message: "Unable to generate similarity report"
      });
    }
  }
);

// Instructor grades a submission
router.patch(
  "/:id/grade",
  protect,
  authorizeRoles("instructor"),
  gradeSubmission
);

// Instructor views submissions for one assignment
router.get(
  "/assignment/:assignmentId",
  protect,
  authorizeRoles("instructor"),
  async (req, res) => {
    try {
      const { assignmentId } = req.params;

      if (!mongoose.isValidObjectId(assignmentId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid assignment ID"
        });
      }

      const assignment = await Assignment.findById(assignmentId);

      if (!assignment) {
        return res.status(404).json({
          success: false,
          message: "Assignment not found"
        });
      }

      if (!assignment.createdBy || assignment.createdBy.toString() !== req.user.id) {
        return res.status(403).json({
          success: false,
          message: "You can only view submissions for your own assignments"
        });
      }

      const rawSubmissions = await Submission.find({
        assignment: assignmentId
      })
        .select("-text")
        .populate("student", "name email")
        .sort({ submittedAt: -1 })
        .lean();

      const submissions = await attachFeedbackToSubmissions(rawSubmissions);

      return res.status(200).json({
        success: true,
        count: submissions.length,
        submissions
      });
    } catch (error) {
      console.error("Fetch assignment submissions error:", error.message);
      return res.status(500).json({
        success: false,
        message: "Unable to fetch assignment submissions"
      });
    }
  }
);

router.patch("/:id", protect, updateSubmission);

// Fetch one submission
// Students can only access their own submission
router.get("/:id", protect, async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid submission ID"
      });
    }

    const submission = await Submission.findById(id)
      .populate("student", "name email")
      .populate("assignment", "title course dueDate maxMarks createdBy");

    if (!submission) {
      return res.status(404).json({
        success: false,
        message: "Submission not found"
      });
    }

    const studentId = String(
      submission.student?._id || submission.student
    );

    const currentUserId = String(req.user.id || req.user._id);

    if (
      req.user.role === "student" &&
      studentId !== currentUserId
    ) {
      return res.status(403).json({
        success: false,
        message: "You can only view your own submission"
      });
    }

        if (req.user.role === "instructor") {
      const asgOwner = String(
        submission.assignment?.createdBy?._id || submission.assignment?.createdBy || ""
      );
      if (asgOwner && asgOwner !== currentUserId) {
        return res.status(403).json({
          success: false,
          message: "You can only view submissions for your own assignments"
        });
      }
    }

    let analysis = null;

    if (req.user.role === "instructor") {
      analysis = await analyzeSubmission(submission._id);
    }

    const feedbackDetails = await Feedback.findOne({ submission: submission._id })
      .populate("instructor", "name email")
      .lean();

    const submissionObj = submission.toObject();
    submissionObj.feedbackDetails = feedbackDetails || null;
    submissionObj.feedbackStatus = resolveFeedbackStatus(
      submissionObj,
      feedbackDetails
    );
    if (feedbackDetails && !submissionObj.grade && feedbackDetails.grade) {
      submissionObj.grade = feedbackDetails.grade;
    }

    return res.status(200).json({
      success: true,
      serverTime: new Date().toISOString(),
      submission: submissionObj,
      analysis,
      feedbackDetails: feedbackDetails || null
    });
  } catch (error) {
    console.error("Fetch submission error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to fetch submission"
    });
  }
});

module.exports = router;
