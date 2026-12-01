const mongoose = require("mongoose");

const pairComparisonSchema = new mongoose.Schema(
  {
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
  { _id: false }
);

const similarityReportSchema = new mongoose.Schema(
  {
    assignment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Assignment",
      required: true,
      unique: true
    },
    generatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },
    ngramSize: {
      type: Number,
      required: true,
      default: 3,
      min: 1,
      max: 10
    },
    similarityThreshold: {
      type: Number,
      required: true,
      default: 30,
      min: 0,
      max: 100
    },
    minimumMatchingNGrams: {
      type: Number,
      required: true,
      default: 3,
      min: 1
    },
    settingsUpdatedAt: {
      type: Date,
      default: null
    },
    latestSubmissionUpdatedAt: {
      type: Date,
      default: null
    },
    totalSubmissions: {
      type: Number,
      default: 0,
      min: 0
    },
    totalPairs: {
      type: Number,
      default: 0,
      min: 0
    },
    flaggedPairsCount: {
      type: Number,
      default: 0,
      min: 0
    },
    highestSimilarity: {
      type: Number,
      default: 0,
      min: 0,
      max: 100
    },
    averageSimilarity: {
      type: Number,
      default: 0,
      min: 0,
      max: 100
    },
    pairsTruncated: {
      type: Boolean,
      default: false
    },
    flaggedPairs: {
      type: [pairComparisonSchema],
      default: []
    },
    allPairs: {
      type: [pairComparisonSchema],
      default: []
    },
    generatedAt: {
      type: Date,
      default: Date.now
    }
  },
  { timestamps: true }
);

similarityReportSchema.index({ updatedAt: -1 });

module.exports = mongoose.model("SimilarityReport", similarityReportSchema);
