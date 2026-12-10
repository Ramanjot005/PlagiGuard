// javascript
const mongoose = require("mongoose");
const Submission = require("../models/Submission");
const Assignment = require("../models/Assignment");
const Settings = require("../models/Settings");
const Feedback = require("../models/Feedback");
const {
  attachFeedbackToSubmissions
} = require("./feedbackController");

const {
  getPairwiseComparisons,
  reanalyzeAllSubmissions,
  generateAssignmentSimilarityReport
} = require("../services/similarityService");

const DEADLINE_PASSED_MESSAGE =
  "Submission deadline has passed. You can no longer submit this assignment.";

function isDeadlinePassed(dueDate, nowMs = Date.now()) {
  if (dueDate === null || dueDate === undefined || dueDate === "") {
    return false;
  }

  const deadlineMs = new Date(dueDate).getTime();
  if (Number.isNaN(deadlineMs)) {
    return false;
  }

  return nowMs >= deadlineMs;
}

// POST /api/submissions
// Create a submission and run similarity analysis.
const createSubmission = async (req, res) => {
  try {
    const { assignment, filename, text } = req.body;

    if (!mongoose.isValidObjectId(assignment)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid assignment ID"
      });
    }

    const assignmentExists = await Assignment.findById(assignment);

    if (!assignmentExists) {
      return res.status(404).json({
        success: false,
        message: "Assignment not found"
      });
    }

    if (isDeadlinePassed(assignmentExists.dueDate)) {
      return res.status(400).json({
        success: false,
        message: DEADLINE_PASSED_MESSAGE
      });
    }

    if (typeof text !== "string" || !text.trim()) {
      return res.status(400).json({
        success: false,
        message: "Submission text is required"
      });
    }

    const cleanText = text.trim();
    const wordCount = cleanText.split(/\s+/).filter(Boolean).length;

    // Enforce the configured minimum word count.
    const settings = await Settings.findOne({ key: "global" }).lean();
    const globalMinWords = settings?.minimumWords ?? 20;
    const minimumWords = assignmentExists.minWords ?? globalMinWords;

    if (wordCount < minimumWords) {
      return res.status(400).json({
        success: false,
        message: `Your submission has ${wordCount} words. Minimum required words: ${minimumWords}.`
      });
    }

    const submission = await Submission.create({
      student: req.user.id,
      assignment,
      filename:
        typeof filename === "string" && filename.trim()
          ? filename.trim()
          : "submission.txt",
      text: cleanText,
      wordCount
    });

    let analysis = null;
    let warning = null;

    try {
      const analyses = await reanalyzeAllSubmissions();

      analysis = analyses.find(
        result => String(result.submissionId) === String(submission._id)
      );

      if (!analysis) {
        throw new Error(
          "New submission was not included in similarity analysis"
        );
      }
    } catch (error) {
      console.error("Similarity analysis error:", error.message);

      warning =
        "Submission saved, but similarity analysis could not be completed.";
    }

    try {
      await generateAssignmentSimilarityReport(
        assignment,
        assignmentExists.createdBy || null
      );
    } catch (reportError) {
      console.error(
        "Assignment similarity report update error:",
        reportError.message
      );
    }

    const savedSubmission = await Submission.findById(submission._id)
      .select("-text")
      .populate("student", "name email")
      .populate("assignment", "title course dueDate maxMarks");

    return res.status(201).json({
      success: true,
      message: warning
        ? "Submission saved successfully"
        : "Submission saved and analyzed successfully",
      submission: savedSubmission,
      analysis,
      warning
    });
  } catch (error) {
    console.error("Create submission error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to create submission"
    });
  }
};

// GET /api/submissions/my
// Return only the logged-in student's submissions.
const getMySubmissions = async (req, res) => {
  try {
    const rawSubmissions = await Submission.find({
      student: req.user.id
    })
      .select("-text")
      .populate("assignment", "title course dueDate maxMarks")
      .sort({ createdAt: -1 })
      .lean();

    const submissions = await attachFeedbackToSubmissions(rawSubmissions);

    return res.status(200).json({
      success: true,
      count: submissions.length,
      submissions
    });
  } catch (error) {
    console.error("Get my submissions error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch submissions"
    });
  }
};

// GET /api/submissions/reports
// Return submissions and pairwise similarity comparisons.
const getSubmissionReports = async (req, res) => {
  try {
    const myAssignments = await Assignment.find({ createdBy: req.user.id }).select("_id").lean();
    const assignmentIds = myAssignments.map(a => a._id);

    const [rawSubmissions, comparisons] = await Promise.all([
      Submission.find({ assignment: { $in: assignmentIds } })
        .select("-text")
        .populate("student", "name email")
        .populate("assignment", "title course maxMarks")
        .sort({ createdAt: -1 })
        .lean(),

      getPairwiseComparisons(assignmentIds)
    ]);

    const submissions = await attachFeedbackToSubmissions(rawSubmissions);

    return res.status(200).json({
      success: true,
      count: submissions.length,
      submissions,
      comparisons
    });
  } catch (error) {
    console.error("Get submission reports error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch submission reports"
    });
  }
};

// PUT /api/submissions/:id
// Update submission text or filename.
const updateSubmission = async (req, res) => {
  try {
    const { id } = req.params;
    const body = req.body || {};

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid submission ID"
      });
    }

    const submission = await Submission.findById(id);

    if (!submission) {
      return res.status(404).json({
        success: false,
        message: "Submission not found"
      });
    }

    // Only the student who submitted this work can update it
    if (
      req.user.role !== "student" ||
      String(submission.student) !== String(req.user.id)
    ) {
      return res.status(403).json({
        success: false,
        message: "Only the student who submitted this work can update it"
      });
    }

    // Submissions that have already been graded cannot be modified
    if (submission.marks !== null && submission.marks !== undefined) {
      return res.status(400).json({
        success: false,
        message: "Cannot update a submission that has already been graded"
      });
    }

    const assignmentExists = await Assignment.findById(submission.assignment);

    if (assignmentExists && isDeadlinePassed(assignmentExists.dueDate)) {
      return res.status(400).json({
        success: false,
        message: DEADLINE_PASSED_MESSAGE
      });
    }

    const hasText = Object.prototype.hasOwnProperty.call(body, "text");
    const hasFilename = Object.prototype.hasOwnProperty.call(
      body,
      "filename"
    );

    if (!hasText && !hasFilename) {
      return res.status(400).json({
        success: false,
        message: "Submission text or filename is required"
      });
    }

    if (hasText) {
      if (typeof body.text !== "string" || !body.text.trim()) {
        return res.status(400).json({
          success: false,
          message: "Submission text must be a non-empty string"
        });
      }

      const cleanText = body.text.trim();
      const wordCount = cleanText.split(/\s+/).filter(Boolean).length;

      const settings = await Settings.findOne({ key: "global" }).lean();
      const globalMinWords = settings?.minimumWords ?? 20;
      const minimumWords = assignmentExists?.minWords ?? globalMinWords;

      if (wordCount < minimumWords) {
        return res.status(400).json({
          success: false,
          message: `Your submission has ${wordCount} words. Minimum required words: ${minimumWords}.`
        });
      }

      submission.text = cleanText;
      submission.wordCount = wordCount;
    }

    if (hasFilename) {
      if (
        typeof body.filename !== "string" ||
        !body.filename.trim()
      ) {
        return res.status(400).json({
          success: false,
          message: "Filename must be a non-empty string"
        });
      }

      submission.filename = body.filename.trim();
    }

    await submission.save();

    let analysis;

    if (hasText) {
      try {
        const analyses = await reanalyzeAllSubmissions();

        analysis = analyses.find(
          result => String(result.submissionId) === String(submission._id)
        );

        if (!analysis) {
          throw new Error(
            "Updated submission was not included in similarity analysis"
          );
        }
      } catch (error) {
        console.error(
          "Similarity analysis error after submission update:",
          error.message
        );

        return res.status(500).json({
          success: false,
          message: "Submission was updated, but similarity analysis failed",
          submissionId: submission._id
        });
      }

      try {
        const assignmentDoc = await Assignment.findById(submission.assignment)
          .select("createdBy")
          .lean();
        await generateAssignmentSimilarityReport(
          submission.assignment,
          assignmentDoc?.createdBy || null
        );
      } catch (reportError) {
        console.error(
          "Assignment similarity report update error after submission edit:",
          reportError.message
        );
      }
    }

    const savedSubmission = await Submission.findById(submission._id)
      .select("-text")
      .populate("student", "name email")
      .populate("assignment", "title course dueDate maxMarks");

    return res.status(200).json({
      success: true,
      message: "Submission updated successfully",
      submission: savedSubmission,
      ...(analysis ? { analysis } : {})
    });
  } catch (error) {
    console.error("Update submission error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Submission update failed"
    });
  }
};

// PATCH /api/submissions/:id/grade
// Save marks, feedback and grading status.
const gradeSubmission = async (req, res) => {
  try {
    const { id } = req.params;
    const { marks, feedback, status } = req.body;

    if (req.user.role !== "instructor") {
      return res.status(403).json({
        success: false,
        message: "Only instructors can grade submissions"
      });
    }

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid submission ID"
      });
    }

    const submission = await Submission.findById(id).populate(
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

    if (
      String(submission.assignment.createdBy) !== String(req.user.id)
    ) {
      return res.status(403).json({
        success: false,
        message: "You can only grade submissions for your own assignments"
      });
    }

    if (
      marks === undefined ||
      marks === null ||
      typeof marks !== "number" ||
      !Number.isFinite(marks) ||
      marks < 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Marks must be a valid non-negative number"
      });
    }

    const maxMarks = submission.assignment.maxMarks ?? 100;

    if (marks > maxMarks) {
      return res.status(400).json({
        success: false,
        message: `Marks cannot exceed maximum marks (${maxMarks})`
      });
    }

    if (feedback !== undefined && typeof feedback !== "string") {
      return res.status(400).json({
        success: false,
        message: "Feedback must be text"
      });
    }

    const allowedStatuses = [
      "submitted",
      "flagged",
      "graded",
      "Marked",
      "Needs Revision",
      "Approved"
    ];

    if (status !== undefined && !allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status. Allowed statuses are: ${allowedStatuses.join(", ")}`
      });
    }

    const cleanFeedback =
      typeof feedback === "string" ? feedback.trim() : "";
    const now = new Date();

    submission.set("marks", marks);
    submission.set("feedback", cleanFeedback);
    if (cleanFeedback) {
      submission.feedbackStatus = "Feedback Provided";
      submission.feedbackUpdatedAt = now;
    }
    submission.status = status || "graded";
    submission.markedAt = now;

    await submission.save();

    if (cleanFeedback) {
      const existingFeedback = await Feedback.findOne({ submission: submission._id });
      if (existingFeedback) {
        existingFeedback.instructor = req.user.id;
        existingFeedback.writtenFeedback = cleanFeedback;
        existingFeedback.marks = marks;
        existingFeedback.status = "Feedback Provided";
        existingFeedback.editedAt = now;
        await existingFeedback.save();
      } else {
        await Feedback.create({
          submission: submission._id,
          assignment: submission.assignment._id,
          student: submission.student,
          instructor: req.user.id,
          writtenFeedback: cleanFeedback,
          marks,
          status: "Feedback Provided",
          editedAt: null
        });
      }
    }

    return res.status(200).json({
      success: true,
      message: "Marks and feedback saved successfully",
      submission
    });
  } catch (error) {
    console.error("Grade submission error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to save marks and feedback"
    });
  }
};

module.exports = {
  createSubmission,
  getMySubmissions,
  getSubmissionReports,
  gradeSubmission,
  updateSubmission,
  isDeadlinePassed,
  DEADLINE_PASSED_MESSAGE
};
