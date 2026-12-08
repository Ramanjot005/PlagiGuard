const mongoose = require("mongoose");

const similarityReportPairSchema = new mongoose.Schema(
  {
    report: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "SimilarityReport",
      required: true
    },
    assignment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Assignment",
      required: true
    },
    submission1: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Submission",
      required: true
    },
    submission2: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Submission",
      required: true
    },
    student1: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    student2: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    similarity: {
      type: Number,
      required: true,
      min: 0,
      max: 100
    },
    matchingNGramCount: {
      type: Number,
      default: 0,
      min: 0
    },
    matchingNGrams: {
      type: [String],
      default: []
    },
    flagged: {
      type: Boolean,
      default: false
    }
  },
  { timestamps: true }
);

similarityReportPairSchema.index({ report: 1, similarity: -1, _id: 1 });
similarityReportPairSchema.index({ report: 1, flagged: 1, similarity: -1, _id: 1 });
similarityReportPairSchema.index({ assignment: 1, flagged: 1, similarity: -1, _id: 1 });

module.exports = mongoose.model(
  "SimilarityReportPair",
  similarityReportPairSchema
);
