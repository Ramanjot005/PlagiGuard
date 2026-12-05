
require("dotenv").config();

const { randomUUID } = require("crypto");
const mongoose = require("mongoose");
const connectDB = require("./config/db");

const User = require("./models/User");
const Assignment = require("./models/Assignment");
const Submission = require("./models/Submission");

const {
    analyzeSubmission,
    getPairwiseComparisons,
    reanalyzeAllSubmissions
} = require("./services/similarityService");

const createdUserIds = [];
const createdAssignmentIds = [];
const createdSubmissionIds = [];

async function runTest() {
    try {
        const testDatabaseName = "plagiguard_similarity_test";
        await connectDB({ dbName: testDatabaseName });

        if (mongoose.connection.name !== testDatabaseName) {
            throw new Error(
                `Refusing to run against database "${mongoose.connection.name}"; expected "${testDatabaseName}"`
            );
        }

        const isAtlas = mongoose.connection.host.endsWith(".mongodb.net");
        console.log(
            `Connected to ${isAtlas ? "MongoDB Atlas" : "MongoDB"} test database "${mongoose.connection.name}"`
        );

        const runId = randomUUID();
        const sharedText =
            "Artificial intelligence is transforming modern education by improving personalized learning experiences, automated formative feedback, and adaptive assessment workflows across university courses.";
        const wordCount = sharedText.split(/\s+/).filter(Boolean).length;

        // Create instructor
        const instructor = await User.create({
            name: "Professor",
            email: `prof-${runId}@test.invalid`,
            passwordHash: "test-password-hash",
            role: "instructor"
        });
        createdUserIds.push(instructor._id);

        // Create three students
        const student1 = await User.create({
            name: "Aditi",
            email: `aditi-${runId}@test.invalid`,
            passwordHash: "test-password-hash",
            role: "student"
        });
        createdUserIds.push(student1._id);

        const student2 = await User.create({
            name: "Rahul",
            email: `rahul-${runId}@test.invalid`,
            passwordHash: "test-password-hash",
            role: "student"
        });
        createdUserIds.push(student2._id);

        const student3 = await User.create({
            name: "Neha",
            email: `neha-${runId}@test.invalid`,
            passwordHash: "test-password-hash",
            role: "student"
        });
        createdUserIds.push(student3._id);

        // Create three assignments
        const assignment = await Assignment.create({
            title: `AI Assignment 1 ${runId}`,
            course: "Computer Science",
            createdBy: instructor._id
        });
        createdAssignmentIds.push(assignment._id);

        const secondAssignment = await Assignment.create({
            title: `AI Assignment 2 ${runId}`,
            course: "Computer Science",
            createdBy: instructor._id
        });
        createdAssignmentIds.push(secondAssignment._id);

        const thirdAssignment = await Assignment.create({
            title: `AI Assignment 3 ${runId}`,
            course: "Computer Science",
            createdBy: instructor._id
        });
        createdAssignmentIds.push(thirdAssignment._id);

        // Same-assignment submissions from two different students (identical text -> should match)
        const sub1 = await Submission.create({
            student: student1._id,
            assignment: assignment._id,
            filename: "aditi.txt",
            text: sharedText,
            wordCount
        });
        createdSubmissionIds.push(sub1._id);

        const sub2 = await Submission.create({
            student: student2._id,
            assignment: assignment._id,
            filename: "rahul.txt",
            text: sharedText,
            wordCount
        });
        createdSubmissionIds.push(sub2._id);

        // Different-assignment submission with identical text from a third student (must NOT match sub1/sub2)
        const sub3 = await Submission.create({
            student: student3._id,
            assignment: secondAssignment._id,
            filename: "neha_other_asg.txt",
            text: sharedText,
            wordCount
        });
        createdSubmissionIds.push(sub3._id);

        // Same-assignment submissions from the SAME student (must NOT match each other)
        const sub4a = await Submission.create({
            student: student1._id,
            assignment: thirdAssignment._id,
            filename: "aditi_draft1.txt",
            text: sharedText,
            wordCount
        });
        createdSubmissionIds.push(sub4a._id);

        const sub4b = await Submission.create({
            student: student1._id,
            assignment: thirdAssignment._id,
            filename: "aditi_draft2.txt",
            text: sharedText,
            wordCount
        });
        createdSubmissionIds.push(sub4b._id);

        // 1. Verify analyzeSubmission(): same-assignment match + bidirectional update, cross-assignment ignored, same-student ignored
        const directSub1 = await analyzeSubmission(sub1._id);
        const directSub2After = await Submission.findById(sub2._id).lean();
        const directSub3 = await analyzeSubmission(sub3._id);
        const directSub4a = await analyzeSubmission(sub4a._id);

        if (
            directSub1.maxSimilarity !== 100 ||
            directSub1.flagged !== true ||
            String(directSub1.topMatch?.submission) !== String(sub2._id) ||
            directSub2After?.maxSimilarity !== 100 ||
            directSub2After?.flagged !== true ||
            String(directSub2After?.topMatch?.submission) !== String(sub1._id)
        ) {
            throw new Error("analyzeSubmission failed to match same-assignment submissions or perform bidirectional update");
        }

        if (
            directSub3.maxSimilarity !== 0 ||
            directSub3.flagged !== false ||
            directSub3.topMatch?.submission !== null ||
            directSub3.matchingNGrams.length !== 0
        ) {
            throw new Error("analyzeSubmission compared submissions across different assignments");
        }

        if (
            directSub4a.maxSimilarity !== 0 ||
            directSub4a.flagged !== false ||
            directSub4a.topMatch?.submission !== null
        ) {
            throw new Error("analyzeSubmission compared submissions from the same student");
        }

        // 2. Verify reanalyzeAllSubmissions(): same-assignment matches, cross-assignment & same-student excluded
        const analyses = await reanalyzeAllSubmissions();
        const [savedAssignment, savedSub1, savedSub2, savedSub3, savedSub4a, savedSub4b] = await Promise.all([
            Assignment.findById(assignment._id).lean(),
            Submission.findById(sub1._id).lean(),
            Submission.findById(sub2._id).lean(),
            Submission.findById(sub3._id).lean(),
            Submission.findById(sub4a._id).lean(),
            Submission.findById(sub4b._id).lean()
        ]);
        const firstAnalysis = analyses.find(
            result => String(result.submissionId) === String(sub1._id)
        );
        const secondAnalysis = analyses.find(
            result => String(result.submissionId) === String(sub2._id)
        );
        const thirdAnalysis = analyses.find(
            result => String(result.submissionId) === String(sub3._id)
        );

        if (
            !firstAnalysis ||
            !secondAnalysis ||
            !thirdAnalysis ||
            !savedAssignment ||
            savedAssignment.course !== "Computer Science" ||
            !savedSub1 ||
            !savedSub2 ||
            !savedSub3 ||
            !savedSub4a ||
            !savedSub4b ||
            savedSub1.maxSimilarity !== 100 ||
            savedSub1.flagged !== true ||
            savedSub2.maxSimilarity !== 100 ||
            savedSub2.flagged !== true ||
            String(savedSub1.topMatch.submission) !== String(sub2._id) ||
            String(savedSub2.topMatch.submission) !== String(sub1._id) ||
            savedSub3.maxSimilarity !== 0 ||
            savedSub3.flagged !== false ||
            savedSub3.topMatch.submission !== null ||
            thirdAnalysis.maxSimilarity !== 0 ||
            savedSub4a.maxSimilarity !== 0 ||
            savedSub4a.flagged !== false ||
            savedSub4a.topMatch.submission !== null ||
            savedSub4b.maxSimilarity !== 0 ||
            savedSub4b.flagged !== false ||
            savedSub4b.topMatch.submission !== null
        ) {
            throw new Error("reanalyzeAllSubmissions did not enforce same-assignment and different-student rules");
        }

        // 3. Verify getPairwiseComparisons() both when assignmentIds is null and when passed an array of assignments
        const [allComparisons, scopedComparisons] = await Promise.all([
            getPairwiseComparisons(null),
            getPairwiseComparisons([assignment._id, secondAssignment._id, thirdAssignment._id])
        ]);

        const isPairBetween = (pair, idA, idB) =>
            (String(pair.submission1) === String(idA) && String(pair.submission2) === String(idB)) ||
            (String(pair.submission1) === String(idB) && String(pair.submission2) === String(idA));

        const verifyComparisonList = (comparisons, label) => {
            if (
                comparisons.some(
                    c =>
                        !c.assignment1 ||
                        !c.assignment2 ||
                        String(c.assignment1) !== String(c.assignment2) ||
                        String(c.student1) === String(c.student2)
                )
            ) {
                throw new Error(`${label} returned a cross-assignment or same-student pair`);
            }

            const sameAsgPair = comparisons.find(c => isPairBetween(c, sub1._id, sub2._id));
            if (!sameAsgPair || sameAsgPair.similarity !== 100 || sameAsgPair.flagged !== true) {
                throw new Error(`${label} did not return the expected 100% same-assignment match`);
            }

            const forbiddenIds = new Set([String(sub3._id), String(sub4a._id), String(sub4b._id)]);
            if (
                comparisons.some(
                    c => forbiddenIds.has(String(c.submission1)) || forbiddenIds.has(String(c.submission2))
                )
            ) {
                throw new Error(`${label} included a cross-assignment or same-student pair involving sub3/sub4a/sub4b`);
            }
        };

        verifyComparisonList(allComparisons, "getPairwiseComparisons(null)");
        verifyComparisonList(scopedComparisons, "getPairwiseComparisons(assignmentIds)");

        console.log("\n========== RESULT ==========");
        console.log("Same-assignment match (sub1 <-> sub2):", firstAnalysis.maxSimilarity + "%");
        console.log("Different-assignment submission (sub3):", thirdAnalysis.maxSimilarity + "%");
        console.log("Same-student submissions (sub4a, sub4b):", savedSub4a.maxSimilarity + "% / " + savedSub4b.maxSimilarity + "%");
        console.log("getPairwiseComparisons(null) pairs:", allComparisons.length);
        console.log("getPairwiseComparisons(assignmentIds) pairs:", scopedComparisons.length);
        console.log("Re-analyzed submissions:", analyses.length);

        console.log("\nTest completed successfully.");
    } catch (err) {
        console.error(err);
        process.exitCode = 1;
    } finally {
        if (mongoose.connection.readyState === 1) {
            try {
                if (createdSubmissionIds.length) {
                    await Submission.deleteMany({
                        _id: { $in: createdSubmissionIds }
                    });
                }

                if (createdAssignmentIds.length) {
                    await Assignment.deleteMany({
                        _id: { $in: createdAssignmentIds }
                    });
                }

                if (createdUserIds.length) {
                    await User.deleteMany({
                        _id: { $in: createdUserIds }
                    });
                }
            } catch (cleanupError) {
                console.error("Failed to clean up similarity test data:", cleanupError);
                process.exitCode = 1;
            }
        }

        try {
            await mongoose.disconnect();
        } catch (disconnectError) {
            console.error("Failed to disconnect from MongoDB:", disconnectError);
            process.exitCode = 1;
        }
    }
}

runTest();
