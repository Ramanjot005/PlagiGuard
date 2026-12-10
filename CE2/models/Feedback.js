const mongoose = require("mongoose");

const feedbackSchema = new mongoose.Schema(
  {
    submission: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Submission",
      required: true,
      unique: true
    },

    assignment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Assignment",
      required: true
    },

    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    instructor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    writtenFeedback: {
      type: String,
      required: true,
      trim: true,
      maxlength: 5000
    },

    improvementSuggestions: {
      type: String,
      default: "",
      trim: true,
      maxlength: 5000
    },

    marks: {
      type: Number,
      default: null,
      min: 0
    },

    grade: {
      type: String,
      default: "",
      trim: true,
      maxlength: 30
    },

    status: {
      type: String,
      enum: ["Pending Feedback", "Feedback Provided"],
      default: "Feedback Provided"
    },

    editedAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
);

feedbackSchema.index({ student: 1, updatedAt: -1 });
feedbackSchema.index({ instructor: 1, assignment: 1 });

module.exports = mongoose.model("Feedback", feedbackSchema);
