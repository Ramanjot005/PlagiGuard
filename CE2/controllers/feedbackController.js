const mongoose = require("mongoose");
const Feedback = require("../models/Feedback");
const Submission = require("../models/Submission");

const ALLOWED_SUBMISSION_STATUSES = [
  "submitted",
  "flagged",
  "graded",
  "Marked",
  "Needs Revision",
  "Approved"
];

/**
 * Derive a normalized feedback status label from a submission and optional feedback document.
 */
function resolveFeedbackStatus(submission, feedbackDoc = null) {
  if (feedbackDoc && feedbackDoc.status) {
    return feedbackDoc.status;
  }
  if (submission?.feedbackStatus === "Feedback Provided") {
    return "Feedback Provided";
  }
  if (typeof submission?.feedback === "string" && submission.feedback.trim()) {
    return "Feedback Provided";
  }
  return "Pending Feedback";
}

/**
 * Attach persisted Feedback details and normalized feedbackStatus to lean/plain submission records.
 */
async function attachFeedbackToSubmissions(submissions) {
  if (!Array.isArray(submissions) || submissions.length === 0) {
    return [];
  }

  const submissionIds = submissions.map(item => item._id).filter(Boolean);
  const feedbackDocs = submissionIds.length
    ? await Feedback.find({ submission: { $in: submissionIds } })
        .populate("instructor", "name email")
        .lean()
    : [];

  const feedbackBySubmissionId = new Map(
    feedbackDocs.map(doc => [String(doc.submission), doc])
  );

  return submissions.map(item => {
    const plain = typeof item.toObject === "function" ? item.toObject() : { ...item };
    const feedbackDoc = feedbackBySubmissionId.get(String(plain._id)) || null;
    plain.feedbackDetails = feedbackDoc;
    plain.feedbackStatus = resolveFeedbackStatus(plain, feedbackDoc);
    if (feedbackDoc && !plain.grade && feedbackDoc.grade) {
      plain.grade = feedbackDoc.grade;
    }
    return plain;
  });
}

// GET /api/feedback/my
// Student views feedback for their own submissions only.
const getMyFeedback = async (req, res) => {
  try {
    if (req.user.role !== "student") {
      return res.status(403).json({
        success: false,
        message: "Only students can access their own feedback list"
      });
    }

    const feedbacks = await Feedback.find({ student: req.user.id })
      .populate("assignment", "title course maxMarks dueDate")
      .populate(
        "submission",
        "filename wordCount submittedAt status marks grade feedbackStatus"
      )
      .populate("instructor", "name email")
      .sort({ updatedAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      count: feedbacks.length,
      feedbacks
    });
  } catch (error) {
    console.error("Get my feedback error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to fetch feedback"
    });
  }
};

// GET /api/feedback/submission/:submissionId
// Fetch feedback for one submission (owning student or owning assignment instructor only).
const getSubmissionFeedback = async (req, res) => {
  try {
    const { submissionId } = req.params;

    if (!mongoose.isValidObjectId(submissionId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid submission ID"
      });
    }

    const submission = await Submission.findById(submissionId)
      .select("student assignment marks grade feedback feedbackStatus feedbackUpdatedAt markedAt status")
      .populate("assignment", "title course maxMarks createdBy")
      .lean();

    if (!submission) {
      return res.status(404).json({
        success: false,
        message: "Submission not found"
      });
    }

    const currentUserId = String(req.user.id);

    if (
      req.user.role === "student" &&
      String(submission.student) !== currentUserId
    ) {
      return res.status(403).json({
        success: false,
        message: "You can only view feedback for your own submissions"
      });
    }

    if (
      req.user.role === "instructor" &&
      String(submission.assignment?.createdBy || "") !== currentUserId
    ) {
      return res.status(403).json({
        success: false,
        message: "You can only view feedback for your own assignments"
      });
    }

    const feedback = await Feedback.findOne({ submission: submissionId })
      .populate("instructor", "name email")
      .lean();

    return res.status(200).json({
      success: true,
      feedbackStatus: resolveFeedbackStatus(submission, feedback),
      feedback: feedback || null
    });
  } catch (error) {
    console.error("Get submission feedback error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to fetch submission feedback"
    });
  }
};

// POST / PUT / PATCH /api/feedback/submission/:submissionId
// Owning instructor creates or edits feedback (with optional marks & grade) for a submission.
const upsertSubmissionFeedback = async (req, res) => {
  try {
    if (req.user.role !== "instructor") {
      return res.status(403).json({
        success: false,
        message: "Only instructors can provide feedback"
      });
    }

    const { submissionId } = req.params;
    const body = req.body || {};

    if (!mongoose.isValidObjectId(submissionId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid submission ID"
      });
    }

    const submission = await Submission.findById(submissionId).populate(
      "assignment",
      "title maxMarks createdBy"
    );

    if (!submission) {
      return res.status(404).json({
        success: false,
        message: "Submission not found"
      });
    }

    if (!submission.assignment) {
      return res.status(404).json({
        success: false,
        message: "Associated assignment not found"
      });
    }

    if (String(submission.assignment.createdBy) !== String(req.user.id)) {
      return res.status(403).json({
        success: false,
        message: "You can only provide feedback on submissions for your own assignments"
      });
    }

    const {
      writtenFeedback,
      improvementSuggestions,
      marks,
      grade,
      status
    } = body;

    if (typeof writtenFeedback !== "string" || !writtenFeedback.trim()) {
      return res.status(400).json({
        success: false,
        message: "Written feedback is required"
      });
    }

    const cleanWrittenFeedback = writtenFeedback.trim();
    if (cleanWrittenFeedback.length > 5000) {
      return res.status(400).json({
        success: false,
        message: "Written feedback cannot exceed 5000 characters"
      });
    }

    if (
      improvementSuggestions !== undefined &&
      improvementSuggestions !== null &&
      typeof improvementSuggestions !== "string"
    ) {
      return res.status(400).json({
        success: false,
        message: "Improvement suggestions must be text"
      });
    }

    const cleanSuggestions =
      typeof improvementSuggestions === "string"
        ? improvementSuggestions.trim()
        : "";
    if (cleanSuggestions.length > 5000) {
      return res.status(400).json({
        success: false,
        message: "Improvement suggestions cannot exceed 5000 characters"
      });
    }

    const maxMarks = submission.assignment.maxMarks ?? 100;
    const hasMarksField = Object.prototype.hasOwnProperty.call(body, "marks");
    let normalizedMarks = null;

    if (marks !== undefined && marks !== null && marks !== "") {
      if (typeof marks !== "number" || !Number.isFinite(marks) || marks < 0) {
        return res.status(400).json({
          success: false,
          message: "Marks must be a valid non-negative number"
        });
      }
      if (marks > maxMarks) {
        return res.status(400).json({
          success: false,
          message: `Marks cannot exceed maximum marks (${maxMarks})`
        });
      }
      normalizedMarks = marks;
    }

    if (grade !== undefined && grade !== null && typeof grade !== "string") {
      return res.status(400).json({
        success: false,
        message: "Grade must be text"
      });
    }

    const cleanGrade = typeof grade === "string" ? grade.trim() : "";
    if (cleanGrade.length > 30) {
      return res.status(400).json({
        success: false,
        message: "Grade cannot exceed 30 characters"
      });
    }

    if (status !== undefined && !ALLOWED_SUBMISSION_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status. Allowed statuses are: ${ALLOWED_SUBMISSION_STATUSES.join(", ")}`
      });
    }

    const existingFeedback = await Feedback.findOne({ submission: submissionId });
    const isEdit = Boolean(existingFeedback);
    const now = new Date();
    let feedbackDoc;

    if (existingFeedback) {
      existingFeedback.instructor = req.user.id;
      existingFeedback.writtenFeedback = cleanWrittenFeedback;
      if (
        Object.prototype.hasOwnProperty.call(body, "improvementSuggestions")
      ) {
        existingFeedback.improvementSuggestions = cleanSuggestions;
      }
      if (hasMarksField) {
        existingFeedback.marks = normalizedMarks;
      }
      if (Object.prototype.hasOwnProperty.call(body, "grade")) {
        existingFeedback.grade = cleanGrade;
      }
      existingFeedback.status = "Feedback Provided";
      existingFeedback.editedAt = now;
      feedbackDoc = await existingFeedback.save();
    } else {
      feedbackDoc = await Feedback.create({
        submission: submission._id,
        assignment: submission.assignment._id,
        student: submission.student,
        instructor: req.user.id,
        writtenFeedback: cleanWrittenFeedback,
        improvementSuggestions: cleanSuggestions,
        marks: normalizedMarks,
        grade: cleanGrade,
        status: "Feedback Provided",
        editedAt: null
      });
    }

    submission.feedback = feedbackDoc.writtenFeedback;
    submission.feedbackStatus = "Feedback Provided";
    submission.feedbackUpdatedAt = now;
    if (hasMarksField) {
      submission.set("marks", normalizedMarks);
      submission.markedAt = normalizedMarks !== null ? now : null;
    }
    if (Object.prototype.hasOwnProperty.call(body, "grade")) {
      submission.grade = cleanGrade;
    }
    if (status !== undefined) {
      submission.status = status;
    } else if (
      hasMarksField &&
      normalizedMarks !== null &&
      (submission.status === "submitted" || submission.status === "flagged")
    ) {
      submission.status = "graded";
    }

    await submission.save();

    const populatedFeedback = await Feedback.findById(feedbackDoc._id)
      .populate("instructor", "name email")
      .lean();

    const updatedSubmission = await Submission.findById(submission._id)
      .populate("student", "name email")
      .populate("assignment", "title course dueDate maxMarks createdBy")
      .lean();

    if (updatedSubmission) {
      updatedSubmission.feedbackDetails = populatedFeedback;
      updatedSubmission.feedbackStatus = "Feedback Provided";
    }

    return res.status(isEdit ? 200 : 201).json({
      success: true,
      message: isEdit
        ? "Feedback updated successfully"
        : "Feedback submitted successfully",
      feedback: populatedFeedback,
      submission: updatedSubmission
    });
  } catch (error) {
    console.error("Save submission feedback error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to save submission feedback"
    });
  }
};

module.exports = {
  getMyFeedback,
  getSubmissionFeedback,
  upsertSubmissionFeedback,
  attachFeedbackToSubmissions,
  resolveFeedbackStatus
};
