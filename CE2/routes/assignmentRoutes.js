const express = require("express");
const mongoose = require("mongoose");

const {
  getAssignments,
  createAssignment,
  updateAssignment,
  deleteAssignment,
  getAssignmentSimilarityReport
} = require("../controllers/assignmentController");
const {
  protect,
  authorizeRoles
} = require("../middleware/authMiddleware");
const Assignment = require("../models/Assignment");

const router = express.Router();

router.get("/", protect, getAssignments);

router.post(
  "/",
  protect,
  authorizeRoles("instructor"),
  createAssignment
);


router.delete(
  "/:id",
  protect,
  authorizeRoles("instructor"),
  deleteAssignment
);

router.put(
  "/:id",
  protect,
  authorizeRoles("instructor"),
  updateAssignment
);

router.get(
  "/:id/similarity-report",
  protect,
  authorizeRoles("instructor"),
  getAssignmentSimilarityReport
);

router.get("/:id", protect, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid assignment ID"
      });
    }

    const assignment = await Assignment.findById(req.params.id)
      .populate("createdBy", "name email");

    if (!assignment) {
      return res.status(404).json({
        success: false,
        message: "Assignment not found"
      });
    }

    return res.status(200).json({
      success: true,
      serverTime: new Date().toISOString(),
      assignment
    });
  } catch (error) {
    console.error("Get assignment error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to fetch assignment"
    });
  }
});

module.exports = router;
