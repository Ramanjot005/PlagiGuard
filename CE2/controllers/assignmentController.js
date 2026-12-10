// javascript
const mongoose = require("mongoose");
const Assignment = require("../models/Assignment");
const Submission = require("../models/Submission");
const SimilarityReport = require("../models/SimilarityReport");
const SimilarityReportPair = require("../models/SimilarityReportPair");
const {
  generateAssignmentSimilarityReport,
  isAssignmentReportStale
} = require("../services/similarityService");

function parseOptionalMinWords(value) {
  if (
    value === undefined ||
    value === null ||
    (typeof value === "string" && !value.trim())
  ) {
    return { valid: true, value: null };
  }

  const isNumericOrString =
    typeof value === "number" || typeof value === "string";
  const parsed = isNumericOrString ? Number(value) : Number.NaN;

  if (!Number.isInteger(parsed) || parsed < 5 || parsed > 5000) {
    return {
      valid: false,
      message: "Minimum words must be an integer between 5 and 5000"
    };
  }

  return { valid: true, value: parsed };
}

// List assignments.
// Students can see all assignments.
// Instructors can see only their own assignments.
const getAssignments = async (req, res) => {
  try {
    const filter =
      req.user.role === "instructor"
        ? { createdBy: req.user.id }
        : {};

    const assignments = await Assignment.find(filter).sort({
      createdAt: -1
    });

    return res.status(200).json({
      success: true,
      count: assignments.length,
      serverTime: new Date().toISOString(),
      data: assignments
    });
  } catch (error) {
    console.error("Get assignments error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch assignments"
    });
  }
};

// Create an assignment.
const createAssignment = async (req, res) => {
  try {
    const { title, course, description, dueDate, maxMarks, minWords } = req.body;

    if (
      typeof title !== "string" ||
      !title.trim() ||
      typeof course !== "string" ||
      !course.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Assignment title and course are required"
      });
    }

    if (
      description !== undefined &&
      typeof description !== "string"
    ) {
      return res.status(400).json({
        success: false,
        message: "Description must be text"
      });
    }

    if (
      dueDate !== undefined &&
      dueDate !== null &&
      dueDate !== "" &&
      (typeof dueDate !== "string" ||
        Number.isNaN(Date.parse(dueDate)))
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid due date"
      });
    }

    if (
      maxMarks !== undefined &&
      (typeof maxMarks !== "number" ||
        !Number.isFinite(maxMarks) ||
        maxMarks < 1)
    ) {
      return res.status(400).json({
        success: false,
        message: "Maximum marks must be a number greater than or equal to 1"
      });
    }

    const parsedMinWords = parseOptionalMinWords(minWords);
    if (!parsedMinWords.valid) {
      return res.status(400).json({
        success: false,
        message: parsedMinWords.message
      });
    }

    const assignment = await Assignment.create({
      title: title.trim(),
      course: course.trim(),
      description:
        typeof description === "string" ? description.trim() : "",
      dueDate: dueDate || null,
      maxMarks: maxMarks ?? 100,
      minWords: parsedMinWords.value,
      createdBy: req.user.id
    });

    return res.status(201).json({
      success: true,
      message: "Assignment created successfully",
      data: assignment
    });
  } catch (error) {
    console.error("Create assignment error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to create assignment"
    });
  }
};

// Update an assignment only if the logged-in instructor owns it.
const updateAssignment = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid assignment ID"
      });
    }

    const assignment = await Assignment.findById(id);

    if (!assignment) {
      return res.status(404).json({
        success: false,
        message: "Assignment not found"
      });
    }

    if (
      !assignment.createdBy ||
      assignment.createdBy.toString() !== req.user.id
    ) {
      return res.status(403).json({
        success: false,
        message: "You can only update your own assignments"
      });
    }

    const allowedFields = [
      "title",
      "course",
      "description",
      "dueDate",
      "maxMarks",
      "minWords"
    ];

    const updates = {};

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "Provide at least one field to update"
      });
    }

    if (
      updates.title !== undefined &&
      (typeof updates.title !== "string" ||
        !updates.title.trim())
    ) {
      return res.status(400).json({
        success: false,
        message: "Assignment title cannot be empty"
      });
    }

    if (updates.title !== undefined) {
      updates.title = updates.title.trim();
    }

    if (
      updates.course !== undefined &&
      (typeof updates.course !== "string" ||
        !updates.course.trim())
    ) {
      return res.status(400).json({
        success: false,
        message: "Course name cannot be empty"
      });
    }

    if (updates.course !== undefined) {
      updates.course = updates.course.trim();
    }

    if (
      updates.description !== undefined &&
      typeof updates.description !== "string"
    ) {
      return res.status(400).json({
        success: false,
        message: "Description must be text"
      });
    }

    if (updates.description !== undefined) {
      updates.description = updates.description.trim();
    }

    if (
      updates.dueDate !== undefined &&
      updates.dueDate !== null &&
      updates.dueDate !== "" &&
      (typeof updates.dueDate !== "string" ||
        Number.isNaN(Date.parse(updates.dueDate)))
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid due date"
      });
    }

    if (updates.dueDate === "") {
      updates.dueDate = null;
    }

    if (
      updates.maxMarks !== undefined &&
      (typeof updates.maxMarks !== "number" ||
        !Number.isFinite(updates.maxMarks) ||
        updates.maxMarks < 1)
    ) {
      return res.status(400).json({
        success: false,
        message: "Maximum marks must be a number greater than or equal to 1"
      });
    }

    if (updates.minWords !== undefined) {
      const parsedMinWords = parseOptionalMinWords(updates.minWords);
      if (!parsedMinWords.valid) {
        return res.status(400).json({
          success: false,
          message: parsedMinWords.message
        });
      }

      updates.minWords = parsedMinWords.value;
    }

    Object.assign(assignment, updates);
    await assignment.save();

    return res.status(200).json({
      success: true,
      message: "Assignment updated successfully",
      data: assignment
    });
  } catch (error) {
    console.error("Update assignment error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to update assignment"
    });
  }
};


// Delete an assignment only if the logged-in instructor owns it and it has no student submissions.
const deleteAssignment = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid assignment ID"
      });
    }

    const assignment = await Assignment.findById(id);

    if (!assignment) {
      return res.status(404).json({
        success: false,
        message: "Assignment not found"
      });
    }

    if (
      !assignment.createdBy ||
      assignment.createdBy.toString() !== req.user.id
    ) {
      return res.status(403).json({
        success: false,
        message: "You can only delete your own assignments"
      });
    }

    const submissionCount = await Submission.countDocuments({ assignment: id });
    if (submissionCount > 0) {
      return res.status(400).json({
        success: false,
        message: `Cannot delete assignment with ${submissionCount} existing student submission${submissionCount === 1 ? "" : "s"}`
      });
    }

    await Assignment.findByIdAndDelete(id);
    await Promise.all([
      SimilarityReport.deleteMany({ assignment: id }),
      SimilarityReportPair.deleteMany({ assignment: id })
    ]);

    return res.status(200).json({
      success: true,
      message: "Assignment deleted successfully"
    });
  } catch (error) {
    console.error("Delete assignment error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to delete assignment"
    });
  }
};

// Get (and refresh if needed) the assignment-wise similarity report for the owning instructor.
const getAssignmentSimilarityReport = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid assignment ID"
      });
    }

    const assignment = await Assignment.findById(id).lean();

    if (!assignment) {
      return res.status(404).json({
        success: false,
        message: "Assignment not found"
      });
    }

    if (
      !assignment.createdBy ||
      assignment.createdBy.toString() !== req.user.id
    ) {
      return res.status(403).json({
        success: false,
        message: "You can only view similarity reports for your own assignments"
      });
    }

    const forceRefresh = req.query.refresh === "true";
    let report = await SimilarityReport.findOne({ assignment: id }).lean();

    if (forceRefresh || await isAssignmentReportStale(report, id)) {
      const regenerated = await generateAssignmentSimilarityReport(
        id,
        assignment.createdBy
      );
      report = regenerated.toObject();
    }

    const hasAllPageQuery =
      req.query.allPage !== undefined ||
      req.query.allLimit !== undefined ||
      req.query.page !== undefined ||
      req.query.limit !== undefined;
    const hasFlaggedPageQuery =
      req.query.flaggedPage !== undefined ||
      req.query.flaggedLimit !== undefined;

    const allPage = Math.max(
      1,
      Number.parseInt(req.query.allPage ?? req.query.page, 10) || 1
    );
    const allLimit = Math.min(
      200,
      Math.max(1, Number.parseInt(req.query.allLimit ?? req.query.limit, 10) || 200)
    );
    const flaggedPage = Math.max(
      1,
      Number.parseInt(req.query.flaggedPage, 10) || 1
    );
    const flaggedLimit = Math.min(
      200,
      Math.max(1, Number.parseInt(req.query.flaggedLimit, 10) || 200)
    );

    const allSkip = (allPage - 1) * allLimit;
    const flaggedSkip = (flaggedPage - 1) * flaggedLimit;

    if (report && report.pairsTruncated) {
      const [pagedAllPairs, pagedFlaggedPairs] = await Promise.all([
        SimilarityReportPair.find({ report: report._id })
          .sort({ similarity: -1, _id: 1 })
          .skip(allSkip)
          .limit(allLimit)
          .populate("student1", "name email")
          .populate("student2", "name email")
          .populate("submission1", "filename wordCount submittedAt status")
          .populate("submission2", "filename wordCount submittedAt status")
          .lean(),
        SimilarityReportPair.find({ report: report._id, flagged: true })
          .sort({ similarity: -1, _id: 1 })
          .skip(flaggedSkip)
          .limit(flaggedLimit)
          .populate("student1", "name email")
          .populate("student2", "name email")
          .populate("submission1", "filename wordCount submittedAt status")
          .populate("submission2", "filename wordCount submittedAt status")
          .lean()
      ]);

      report.allPairs = pagedAllPairs;
      report.flaggedPairs = pagedFlaggedPairs;
    } else if (report && report.totalPairs > 0) {
      report = await SimilarityReport.findById(report._id)
        .populate("flaggedPairs.student1", "name email")
        .populate("flaggedPairs.student2", "name email")
        .populate("flaggedPairs.submission1", "filename wordCount submittedAt status")
        .populate("flaggedPairs.submission2", "filename wordCount submittedAt status")
        .populate("allPairs.student1", "name email")
        .populate("allPairs.student2", "name email")
        .populate("allPairs.submission1", "filename wordCount submittedAt status")
        .populate("allPairs.submission2", "filename wordCount submittedAt status")
        .lean();

      if (hasAllPageQuery) {
        report.allPairs = (report.allPairs || []).slice(
          allSkip,
          allSkip + allLimit
        );
      }
      if (hasFlaggedPageQuery) {
        report.flaggedPairs = (report.flaggedPairs || []).slice(
          flaggedSkip,
          flaggedSkip + flaggedLimit
        );
      }
    }

    if (report) {
      const effectiveAllLimit = report.pairsTruncated || hasAllPageQuery
        ? allLimit
        : Math.max(1, report.totalPairs || 200);
      const effectiveFlaggedLimit = report.pairsTruncated || hasFlaggedPageQuery
        ? flaggedLimit
        : Math.max(1, report.flaggedPairsCount || 200);
      const effectiveAllSkip = report.pairsTruncated || hasAllPageQuery ? allSkip : 0;
      const effectiveFlaggedSkip = report.pairsTruncated || hasFlaggedPageQuery ? flaggedSkip : 0;

      report.pagination = {
        totalPairs: report.totalPairs,
        totalFlaggedPairs: report.flaggedPairsCount,
        allPairs: {
          page: report.pairsTruncated || hasAllPageQuery ? allPage : 1,
          limit: effectiveAllLimit,
          total: report.totalPairs,
          totalPages: Math.max(1, Math.ceil(report.totalPairs / effectiveAllLimit)),
          hasMore: effectiveAllSkip + (report.allPairs?.length || 0) < report.totalPairs
        },
        flaggedPairs: {
          page: report.pairsTruncated || hasFlaggedPageQuery ? flaggedPage : 1,
          limit: effectiveFlaggedLimit,
          total: report.flaggedPairsCount,
          totalPages: Math.max(1, Math.ceil(report.flaggedPairsCount / effectiveFlaggedLimit)),
          hasMore: effectiveFlaggedSkip + (report.flaggedPairs?.length || 0) < report.flaggedPairsCount
        }
      };
    }

    return res.status(200).json({
      success: true,
      assignment: {
        _id: assignment._id,
        title: assignment.title,
        course: assignment.course,
        maxMarks: assignment.maxMarks,
        dueDate: assignment.dueDate,
        minWords: assignment.minWords ?? null
      },
      report
    });
  } catch (error) {
    console.error("Get assignment similarity report error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to generate assignment similarity report"
    });
  }
};

module.exports = {
  getAssignments,
  createAssignment,
  updateAssignment,
  deleteAssignment,
  getAssignmentSimilarityReport
};
