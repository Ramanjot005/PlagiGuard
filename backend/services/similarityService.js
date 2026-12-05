const Assignment = require("../models/Assignment");
const Submission = require("../models/Submission");
const Settings = require("../models/Settings");
const SimilarityReport = require("../models/SimilarityReport");
const SimilarityReportPair = require("../models/SimilarityReportPair");

const MAX_EMBEDDED_ALL_PAIRS = 200;
const MAX_EMBEDDED_FLAGGED_PAIRS = 100;
const MAX_STORED_NGRAMS = 50;
const MAX_PAIR_DOC_NGRAMS = 100;

function tokenize(text) {
    return text
        .toLowerCase()
        .replace(/[^\w\s]/g, " ")
        .split(/\s+/)
        .filter(Boolean);
}

function createNGrams(tokens, n = 3) {
    const grams = new Set();

    for (let i = 0; i <= tokens.length - n; i++) {
        grams.add(tokens.slice(i, i + n).join(" "));
    }

    return grams;
}

function calculateJaccard(setA, setB) {
    const intersection = [...setA].filter(
        gram => setB.has(gram)
    );

    const union = new Set([...setA, ...setB]);

    const score = union.size === 0
        ? 0
        : (intersection.length / union.size) * 100;

    return {
        score: Number(score.toFixed(2)),
        matchingNGrams: intersection
    };
}

async function getAnalysisSettings() {
    const settings = await Settings.findOne({
        key: "global"
    }).lean();

    const analysisSettings = {
        ngramSize: settings?.ngramSize ?? 3,
        similarityThreshold:
            settings?.similarityThreshold ?? 30,
        minimumMatchingNGrams:
            settings?.minimumMatchingNGrams ?? 3,
        minimumWords:
            settings?.minimumWords ?? 20
    };

    if (
        !Number.isInteger(analysisSettings.ngramSize) ||
        analysisSettings.ngramSize < 1 ||
        analysisSettings.ngramSize > 10 ||
        !Number.isFinite(analysisSettings.similarityThreshold) ||
        analysisSettings.similarityThreshold < 0 ||
        analysisSettings.similarityThreshold > 100 ||
        !Number.isInteger(analysisSettings.minimumMatchingNGrams) ||
        analysisSettings.minimumMatchingNGrams < 1
    ) {
        throw new Error("Invalid similarity analysis settings");
    }

    return analysisSettings;
}

async function analyzeSubmission(submissionId) {
    const current = await Submission.findById(submissionId);

    if (!current) {
        throw new Error("Submission not found");
    }

    const settings = await getAnalysisSettings();
    const n = settings.ngramSize;

    const currentGrams = createNGrams(
        tokenize(current.text),
        n
    );

    // Only compare against submissions in the same assignment from different students
    const others = current.assignment
        ? await Submission.find({
            _id: { $ne: current._id },
            assignment: current.assignment,
            student: { $ne: current.student }
        }).select("_id student text maxSimilarity status")
        : [];

    let bestMatch = null;
    let bestScore = 0;
    let bestNGrams = [];

    for (const other of others) {
        const otherGrams = createNGrams(
            tokenize(other.text),
            n
        );

        const result = calculateJaccard(
            currentGrams,
            otherGrams
        );

        if (result.score > bestScore) {
            bestScore = result.score;
            bestMatch = other;
            bestNGrams = result.matchingNGrams;
        }

        // Bidirectional update: if this current submission is a stronger match for the other submission, update it
        const otherMaxSim = other.maxSimilarity ?? 0;
        if (result.score > otherMaxSim) {
            const otherFlagged =
                result.score >= settings.similarityThreshold &&
                result.matchingNGrams.length >= settings.minimumMatchingNGrams;

            const otherUpdates = {
                maxSimilarity: result.score,
                flagged: otherFlagged,
                topMatch: {
                    submission: current._id,
                    student: current.student,
                    similarity: result.score
                },
                matchingNGrams: result.matchingNGrams,
                analysis: {
                    ngramSize: n,
                    analyzedAt: new Date()
                }
            };

            const nonGradedStatuses = ["submitted", "flagged"];
            if (nonGradedStatuses.includes(other.status)) {
                otherUpdates.status = otherFlagged ? "flagged" : "submitted";
            }

            await Submission.findByIdAndUpdate(other._id, { $set: otherUpdates });
        }
    }

    const flagged =
        bestScore >= settings.similarityThreshold &&
        bestNGrams.length >= settings.minimumMatchingNGrams;

    current.maxSimilarity = bestScore;
    current.flagged = flagged;

    current.topMatch = {
        submission: bestMatch?._id ?? null,
        student: bestMatch?.student ?? null,
        similarity: bestScore
    };

    current.matchingNGrams = bestNGrams;

    current.analysis = {
        ngramSize: n,
        analyzedAt: new Date()
    };

    const nonGradedStatuses = ["submitted", "flagged"];
    if (nonGradedStatuses.includes(current.status)) {
        current.status = flagged ? "flagged" : "submitted";
    }

    await current.save();

    return {
        submissionId: current._id,
        maxSimilarity: bestScore,
        flagged,
        topMatch: current.topMatch,
        matchingNGrams: bestNGrams
    };
}

async function getPairwiseComparisons(assignmentIds = null) {
    const settings = await getAnalysisSettings();
    const n = settings.ngramSize;

    let query = {};
    if (Array.isArray(assignmentIds)) {
        if (assignmentIds.length === 0) {
            return [];
        }
        query = { assignment: { $in: assignmentIds } };
    } else if (assignmentIds !== null && assignmentIds !== undefined) {
        query = { assignment: assignmentIds };
    }

    const submissions = await Submission.find(query)
        .select("_id student assignment text")
        .lean();

    const comparisons = [];

    for (let i = 0; i < submissions.length; i++) {
        for (let j = i + 1; j < submissions.length; j++) {
            const first = submissions[i];
            const second = submissions[j];

            if (
                !first.assignment ||
                !second.assignment ||
                String(first.assignment) !== String(second.assignment) ||
                String(first.student) === String(second.student)
            ) {
                continue;
            }

            const gramsA = createNGrams(
                tokenize(first.text), n
            );

            const gramsB = createNGrams(
                tokenize(second.text), n
            );

            const result = calculateJaccard(gramsA, gramsB);

            comparisons.push({
                submission1: first._id,
                submission2: second._id,
                student1: first.student,
                student2: second.student,
                assignment1: first.assignment,
                assignment2: second.assignment,
                similarity: result.score,
                matchingNGrams: result.matchingNGrams,
                flagged:
                    result.score >= settings.similarityThreshold &&
                    result.matchingNGrams.length >= settings.minimumMatchingNGrams
            });
        }
    }

    return comparisons.sort(
        (a, b) => b.similarity - a.similarity
    );
}

async function reanalyzeAllSubmissions() {
    const [settings, submissions] = await Promise.all([
        getAnalysisSettings(),
        Submission.find({})
            .select("_id student assignment text status")
            .sort({ createdAt: 1, _id: 1 })
            .lean()
    ]);

    if (submissions.length === 0) {
        return [];
    }

    const n = settings.ngramSize;
    const gramsList = submissions.map(sub =>
        createNGrams(tokenize(sub.text), n)
    );
    const analyzedAt = new Date();
    const nonGradedStatuses = new Set(["submitted", "flagged"]);

    const results = [];
    const bulkOps = [];

    for (let i = 0; i < submissions.length; i++) {
        const current = submissions[i];
        let bestMatch = null;
        let bestScore = 0;
        let bestNGrams = [];

        for (let j = 0; j < submissions.length; j++) {
            if (i === j) {
                continue;
            }

            const other = submissions[j];
            if (
                !current.assignment ||
                !other.assignment ||
                String(current.assignment) !== String(other.assignment) ||
                String(current.student) === String(other.student)
            ) {
                continue;
            }

            const result = calculateJaccard(gramsList[i], gramsList[j]);
            if (result.score > bestScore) {
                bestScore = result.score;
                bestMatch = other;
                bestNGrams = result.matchingNGrams;
            }
        }

        const flagged =
            bestScore >= settings.similarityThreshold &&
            bestNGrams.length >= settings.minimumMatchingNGrams;

        const topMatch = {
            submission: bestMatch?._id ?? null,
            student: bestMatch?.student ?? null,
            similarity: bestScore
        };

        const updateSet = {
            maxSimilarity: bestScore,
            flagged,
            topMatch,
            matchingNGrams: bestNGrams,
            analysis: {
                ngramSize: n,
                analyzedAt
            },
            updatedAt: analyzedAt
        };

        if (nonGradedStatuses.has(current.status)) {
            updateSet.status = flagged ? "flagged" : "submitted";
        }

        bulkOps.push({
            updateOne: {
                filter: { _id: current._id },
                update: { $set: updateSet }
            }
        });

        results.push({
            submissionId: current._id,
            maxSimilarity: bestScore,
            flagged,
            topMatch,
            matchingNGrams: bestNGrams
        });
    }

    const CHUNK_SIZE = 500;
    for (let i = 0; i < bulkOps.length; i += CHUNK_SIZE) {
        await Submission.bulkWrite(bulkOps.slice(i, i + CHUNK_SIZE));
    }

    return results;
}

async function isAssignmentReportStale(report, assignmentId) {
    if (!report) {
        return true;
    }

    const settings = await getAnalysisSettings();

    if (
        report.ngramSize !== settings.ngramSize ||
        report.similarityThreshold !== settings.similarityThreshold ||
        report.minimumMatchingNGrams !== settings.minimumMatchingNGrams
    ) {
        return true;
    }

    const [submissionCount, latestSubmission] = await Promise.all([
        Submission.countDocuments({ assignment: assignmentId }),
        Submission.findOne({ assignment: assignmentId })
            .sort({ updatedAt: -1 })
            .select("updatedAt")
            .lean()
    ]);

    if (submissionCount !== report.totalSubmissions) {
        return true;
    }

    const latestTime = latestSubmission?.updatedAt
        ? new Date(latestSubmission.updatedAt).getTime()
        : null;
    const snapshotTime = report.latestSubmissionUpdatedAt
        ? new Date(report.latestSubmissionUpdatedAt).getTime()
        : null;

    return latestTime !== snapshotTime;
}

async function generateAssignmentSimilarityReport(assignmentId, generatedBy = null) {
    const [settings, settingsDoc, submissions] = await Promise.all([
        getAnalysisSettings(),
        Settings.findOne({ key: "global" }).select("updatedAt").lean(),
        Submission.find({ assignment: assignmentId })
            .select("_id student text submittedAt updatedAt")
            .sort({ submittedAt: 1, _id: 1 })
            .lean()
    ]);

    const n = settings.ngramSize;
    const gramsList = submissions.map(sub =>
        createNGrams(tokenize(sub.text), n)
    );

    const pairs = [];

    for (let i = 0; i < submissions.length; i++) {
        for (let j = i + 1; j < submissions.length; j++) {
            const first = submissions[i];
            const second = submissions[j];

            if (String(first.student) === String(second.student)) {
                continue;
            }

            const result = calculateJaccard(gramsList[i], gramsList[j]);
            const flagged =
                result.score >= settings.similarityThreshold &&
                result.matchingNGrams.length >= settings.minimumMatchingNGrams;

            pairs.push({
                submission1: first._id,
                submission2: second._id,
                student1: first.student,
                student2: second.student,
                similarity: result.score,
                matchingNGramCount: result.matchingNGrams.length,
                matchingNGrams: result.matchingNGrams,
                flagged
            });
        }
    }

    pairs.sort((a, b) =>
        b.similarity - a.similarity ||
        String(a.submission1).localeCompare(String(b.submission1)) ||
        String(a.submission2).localeCompare(String(b.submission2))
    );

    const flaggedPairs = pairs.filter(pair => pair.flagged);
    const totalSubmissions = submissions.length;
    const totalPairs = pairs.length;
    const flaggedPairsCount = flaggedPairs.length;
    const highestSimilarity = totalPairs > 0 ? pairs[0].similarity : 0;
    const averageSimilarity = totalPairs > 0
        ? Number(
            (
                pairs.reduce((sum, pair) => sum + pair.similarity, 0) /
                totalPairs
            ).toFixed(2)
        )
        : 0;

    const latestSubmissionUpdatedAt = totalSubmissions > 0
        ? new Date(
            Math.max(
                ...submissions.map(sub =>
                    new Date(sub.updatedAt || sub.submittedAt || 0).getTime()
                )
            )
        )
        : null;

    const toEmbeddedPair = pair => ({
        submission1: pair.submission1,
        submission2: pair.submission2,
        student1: pair.student1,
        student2: pair.student2,
        similarity: pair.similarity,
        matchingNGramCount: pair.matchingNGramCount,
        matchingNGrams: pair.matchingNGrams.slice(0, MAX_STORED_NGRAMS),
        flagged: pair.flagged
    });

    const embeddedFlaggedPairs = flaggedPairs
        .slice(0, MAX_EMBEDDED_FLAGGED_PAIRS)
        .map(toEmbeddedPair);
    const embeddedAllPairs = pairs
        .slice(0, MAX_EMBEDDED_ALL_PAIRS)
        .map(toEmbeddedPair);
    const pairsTruncated =
        pairs.length > MAX_EMBEDDED_ALL_PAIRS ||
        flaggedPairs.length > MAX_EMBEDDED_FLAGGED_PAIRS;

    const report = await SimilarityReport.findOneAndUpdate(
        { assignment: assignmentId },
        {
            $set: {
                assignment: assignmentId,
                generatedBy,
                ngramSize: settings.ngramSize,
                similarityThreshold: settings.similarityThreshold,
                minimumMatchingNGrams: settings.minimumMatchingNGrams,
                settingsUpdatedAt: settingsDoc?.updatedAt || null,
                latestSubmissionUpdatedAt,
                totalSubmissions,
                totalPairs,
                flaggedPairsCount,
                highestSimilarity,
                averageSimilarity,
                pairsTruncated,
                flaggedPairs: embeddedFlaggedPairs,
                allPairs: embeddedAllPairs,
                generatedAt: new Date()
            }
        },
        {
            upsert: true,
            returnDocument: "after",
            setDefaultsOnInsert: true
        }
    );

    await SimilarityReportPair.deleteMany({ assignment: assignmentId });

    if (pairs.length > 0) {
        const pairDocs = pairs.map(pair => ({
            report: report._id,
            assignment: assignmentId,
            submission1: pair.submission1,
            submission2: pair.submission2,
            student1: pair.student1,
            student2: pair.student2,
            similarity: pair.similarity,
            matchingNGramCount: pair.matchingNGramCount,
            matchingNGrams: pair.matchingNGrams.slice(0, MAX_PAIR_DOC_NGRAMS),
            flagged: pair.flagged
        }));

        const CHUNK_SIZE = 500;
        for (let i = 0; i < pairDocs.length; i += CHUNK_SIZE) {
            await SimilarityReportPair.insertMany(
                pairDocs.slice(i, i + CHUNK_SIZE)
            );
        }
    }

    return report;
}

async function syncSimilarityAfterSettingsUpdate() {
    const submissionSnapshots = await Submission.find({})
        .select("_id maxSimilarity flagged topMatch matchingNGrams status analysis updatedAt")
        .lean();

    try {
        await reanalyzeAllSubmissions();

        const [submissionAssignmentIds, reportAssignmentIds] = await Promise.all([
            Submission.distinct("assignment"),
            SimilarityReport.distinct("assignment")
        ]);

        const uniqueAssignmentIds = [
            ...new Set([
                ...submissionAssignmentIds.map(String),
                ...reportAssignmentIds.map(String)
            ])
        ];

        if (uniqueAssignmentIds.length === 0) {
            return { updatedAssignments: 0 };
        }

        const assignments = await Assignment.find({
            _id: { $in: uniqueAssignmentIds }
        })
            .select("_id createdBy")
            .lean();

        for (const asg of assignments) {
            await generateAssignmentSimilarityReport(
                asg._id,
                asg.createdBy || null
            );
        }

        return { updatedAssignments: assignments.length };
    } catch (error) {
        if (submissionSnapshots.length > 0) {
            try {
                const rollbackOps = submissionSnapshots.map(snap => ({
                    updateOne: {
                        filter: { _id: snap._id },
                        update: {
                            $set: {
                                maxSimilarity: snap.maxSimilarity,
                                flagged: snap.flagged,
                                topMatch: snap.topMatch,
                                matchingNGrams: snap.matchingNGrams,
                                status: snap.status,
                                analysis: snap.analysis,
                                updatedAt: snap.updatedAt
                            }
                        }
                    }
                }));
                const CHUNK_SIZE = 500;
                for (let i = 0; i < rollbackOps.length; i += CHUNK_SIZE) {
                    await Submission.bulkWrite(rollbackOps.slice(i, i + CHUNK_SIZE));
                }
            } catch (rollbackError) {
                console.error(
                    "Submission rollback error after settings sync failure:",
                    rollbackError.message
                );
            }
        }
        throw error;
    }
}

module.exports = {
    tokenize,
    createNGrams,
    calculateJaccard,
    getAnalysisSettings,
    analyzeSubmission,
    getPairwiseComparisons,
    reanalyzeAllSubmissions,
    isAssignmentReportStale,
    generateAssignmentSimilarityReport,
    syncSimilarityAfterSettingsUpdate,
    MAX_EMBEDDED_ALL_PAIRS,
    MAX_EMBEDDED_FLAGGED_PAIRS,
    MAX_STORED_NGRAMS,
    MAX_PAIR_DOC_NGRAMS
};
