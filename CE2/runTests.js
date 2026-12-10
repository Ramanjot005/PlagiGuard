/**
 * PlagiGuard Phase 2 Comprehensive Test Suite
 * Covers Authentication, Role Barriers, Ownership Scoping,
 * Assignment CRUD, Submissions, Similarity Analysis, Grading, Settings, Profile & Error Handling.
 */

const path = require('path');
if (!process.env.NODE_ENV) {
  process.env.NODE_ENV = 'test';
}
require('dotenv').config({ path: path.resolve(__dirname, '.env') });

const http = require('http');
const { randomUUID } = require('crypto');
const mongoose = require('mongoose');
const connectDB = require('./config/db');

const User = require('./models/User');
const Assignment = require('./models/Assignment');
const Submission = require('./models/Submission');
const Settings = require('./models/Settings');
const SimilarityReport = require('./models/SimilarityReport');
const SimilarityReportPair = require('./models/SimilarityReportPair');
const Feedback = require('./models/Feedback');

const {
  tokenize,
  createNGrams,
  calculateJaccard,
  getPairwiseComparisons
} = require('./services/similarityService');
const {
  createSubmission,
  updateSubmission,
  isDeadlinePassed,
  DEADLINE_PASSED_MESSAGE
} = require('./controllers/submissionController');
const {
  assertLocalDevelopmentSeedSafe,
  getInstructorSeedConfig,
  seedLocalInstructor
} = require('./createInstructor');

// Track all test records created during test execution for cleanup
const createdUserIds = [];
const createdAssignmentIds = [];
const createdSubmissionIds = [];

const BASE_URL = process.env.TEST_API_URL || 'http://127.0.0.1:5000/api';

async function req(endpoint, options = {}, token = null) {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  const res = await fetch(`${BASE_URL}${endpoint}`, {
    ...options,
    headers
  });
  let body;
  try {
    body = await res.json();
  } catch (e) {
    body = await res.text();
  }
  return { status: res.status, body };
}

async function runAllTests() {
  console.log('==================================================');
  console.log('    PLAGIGUARD PHASE 2 AUTOMATED TEST SUITE       ');
  console.log('==================================================\n');

  const results = [];
  let initialSettingsSnapshot = null;
  function record(category, testName, pass, details) {
    results.push({ category, testName, pass, details });
    const mark = pass ? '✓ PASS' : '✗ FAIL';
    console.log(`[${category}] ${mark}: ${testName} (${details})`);
  }

  let canCleanupDb = false;

  try {
    if (process.env.NODE_ENV !== 'test') {
      throw new Error(
        `Refusing to run test suite with NODE_ENV="${process.env.NODE_ENV}". Set NODE_ENV=test.`
      );
    }

    const expectedTestDb = process.env.TEST_DB_NAME || 'PlagiGuard_test';
    if (expectedTestDb.toLowerCase() === 'plagiguard') {
      throw new Error('Refusing to run test suite against production database "PlagiGuard".');
    }

    // Connect to isolated test database to allow tracked cleanup
    await connectDB();

    if (
      !mongoose.connection.name ||
      mongoose.connection.name.toLowerCase() === 'plagiguard' ||
      mongoose.connection.name !== expectedTestDb
    ) {
      throw new Error(
        `Refusing to run against database "${mongoose.connection.name}"; expected isolated test database "${expectedTestDb}".`
      );
    }

    canCleanupDb = true;
    console.log(`Connected to isolated test database: "${mongoose.connection.name}"`);
    initialSettingsSnapshot = await Settings.findOne({ key: 'global' }).lean();

    // -----------------------------------------------------------------
    // 1. UNIT TESTS: Similarity Engine Core Algorithms
    // -----------------------------------------------------------------
    const tokens = tokenize('Hello World! This is a test, with punctuation.');
    record('Similarity Unit', 'tokenize normalizes text & strips punctuation',
      tokens.length === 8 && tokens[0] === 'hello' && !tokens.includes('!'),
      `Tokens: ${tokens.slice(0, 4).join(', ')}...`
    );

    const ngrams = createNGrams(['javascript', 'variables', 'are', 'useful'], 3);
    record('Similarity Unit', 'createNGrams produces correct 3-grams',
      ngrams.size === 2 && ngrams.has('javascript variables are'),
      `Count: ${ngrams.size}`
    );

    const setA = new Set(['word one two', 'word two three']);
    const setB = new Set(['word one two', 'different word phrase']);
    const jaccard = calculateJaccard(setA, setB);
    record('Similarity Unit', 'calculateJaccard calculates exact intersection/union percentage',
      jaccard.score === 33.33 && jaccard.matchingNGrams.length === 1,
      `Score: ${jaccard.score}%`
    );

    // -----------------------------------------------------------------
    // 2. SERVER & HEALTH CHECK
    // -----------------------------------------------------------------
    const health = await req('/health');
    record('Health Check', 'GET /api/health returns 200 OK',
      health.status === 200 && health.body.success === true,
      `status: ${health.status}`
    );

    if (
      health.status !== 200 ||
      health.body?.mode !== 'test' ||
      health.body?.database !== mongoose.connection.name ||
      health.body?.database === 'PlagiGuard'
    ) {
      throw new Error(
        `Refusing to run write tests: server at ${BASE_URL} reported mode="${health.body?.mode || 'unknown'}" database="${health.body?.database || 'unknown'}", expected mode="test" and database="${mongoose.connection.name}". Start the server with NODE_ENV=test.`
      );
    }

    // -----------------------------------------------------------------
    // 3. UNAUTHENTICATED ACCESS GUARDS (401)
    // -----------------------------------------------------------------
    const protectedRoutes = [
      { path: '/assignments', method: 'GET' },
      { path: '/submissions/my', method: 'GET' },
      { path: '/submissions/reports', method: 'GET' },
      { path: '/submissions/reports/pairwise', method: 'GET' },
      { path: '/settings', method: 'GET' },
      { path: '/auth/profile', method: 'GET' },
      { path: '/student/dashboard', method: 'GET' },
      { path: '/instructor/dashboard', method: 'GET' }
    ];
    for (const route of protectedRoutes) {
      const res = await req(route.path, { method: route.method });
      record('Auth Guard', `Unauthenticated ${route.method} ${route.path} blocked (401)`,
        res.status === 401 && res.body.success === false,
        `status: ${res.status}`
      );
    }

    // -----------------------------------------------------------------
    // 4. REGISTRATION VALIDATION
    // -----------------------------------------------------------------
    const runId = randomUUID().slice(0, 8);

    const shortPass = await req('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name: 'Short', email: `short-${runId}@test.invalid`, password: 'short' })
    });
    record('Registration', 'Rejects password < 8 characters (400)',
      shortPass.status === 400,
      `status: ${shortPass.status}`
    );

    const badEmail = await req('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name: 'Bad Email', email: 'invalid-email', password: 'ValidPassword123!' })
    });
    record('Registration', 'Rejects malformed email (400)',
      badEmail.status === 400,
      `status: ${badEmail.status}`
    );

    const emptyName = await req('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name: '   ', email: `valid-${runId}@test.invalid`, password: 'ValidPassword123!' })
    });
    record('Registration', 'Rejects blank/whitespace name (400)',
      emptyName.status === 400,
      `status: ${emptyName.status}`
    );

    // Register Student A
    const stuAEmail = `stuA-${runId}@test.invalid`;
    const stuAPass = 'StudentPassword123!';
    const regStuA = await req('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name: 'Student Alpha', email: stuAEmail, password: stuAPass })
    });
    if (regStuA.body.data?.id) createdUserIds.push(regStuA.body.data.id);
    record('Registration', 'Registers Student Alpha successfully (201)',
      regStuA.status === 201 && regStuA.body.data?.role === 'student',
      `status: ${regStuA.status}`
    );

    // Register Duplicate
    const regDup = await req('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name: 'Duplicate Alpha', email: stuAEmail, password: stuAPass })
    });
    record('Registration', 'Rejects duplicate email with HTTP 409',
      regDup.status === 409,
      `status: ${regDup.status}`
    );

    // Register Student B
    const stuBEmail = `stuB-${runId}@test.invalid`;
    const stuBPass = 'StudentPassword123!';
    const regStuB = await req('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name: 'Student Beta', email: stuBEmail, password: stuBPass })
    });
    if (regStuB.body.data?.id) createdUserIds.push(regStuB.body.data.id);
    record('Registration', 'Registers Student Beta successfully (201)',
      regStuB.status === 201 && regStuB.body.data?.role === 'student',
      `status: ${regStuB.status}`
    );

    // -----------------------------------------------------------------
    // 5. LOGIN & TOKEN VERIFICATION
    // -----------------------------------------------------------------
    const badLogin = await req('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: stuAEmail, password: 'WrongPassword999!' })
    });
    record('Authentication', 'Rejects incorrect password (401)',
      badLogin.status === 401,
      `status: ${badLogin.status}`
    );

    const loginStuA = await req('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: stuAEmail, password: stuAPass })
    });
    const stuAToken = loginStuA.body.token;
    record('Authentication', 'Student Alpha logs in and receives valid JWT (200)',
      loginStuA.status === 200 && !!stuAToken,
      `status: ${loginStuA.status}`
    );

    const loginStuB = await req('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: stuBEmail, password: stuBPass })
    });
    const stuBToken = loginStuB.body.token;
    record('Authentication', 'Student Beta logs in and receives valid JWT (200)',
      loginStuB.status === 200 && !!stuBToken,
      `status: ${loginStuB.status}`
    );

    // Seed Primary Instructor for this isolated test run (avoid relying on pre-existing DB data)
    const bcrypt = require('bcryptjs');
    const inst1Email = `instructor1-${runId}@test.invalid`;
    const inst1Pass = 'InstructorTest123!';
    const inst1Hash = await bcrypt.hash(inst1Pass, 10);
    const inst1User = await User.create({
      name: 'Primary Test Instructor',
      email: inst1Email,
      passwordHash: inst1Hash,
      role: 'instructor'
    });
    createdUserIds.push(inst1User._id);

    // Instructor 1 Login
    const loginInst1 = await req('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: inst1Email, password: inst1Pass })
    });
    const inst1Token = loginInst1.body.token;
    const inst1Id = loginInst1.body.data?.id;
    record('Authentication', 'Primary Instructor logs in successfully (200)',
      loginInst1.status === 200 && loginInst1.body.data?.role === 'instructor' && !!inst1Token,
      `status: ${loginInst1.status}`
    );

    // Create a Second Instructor for cross-instructor ownership testing
    const inst2Email = `instructor2-${runId}@test.invalid`;
    const inst2Pass = 'InstructorTest456!';
    const inst2Hash = await bcrypt.hash(inst2Pass, 10);
    const inst2User = await User.create({
      name: 'Second Instructor',
      email: inst2Email,
      passwordHash: inst2Hash,
      role: 'instructor'
    });
    createdUserIds.push(inst2User._id);

    const loginInst2 = await req('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: inst2Email, password: inst2Pass })
    });
    const inst2Token = loginInst2.body.token;
    record('Authentication', 'Second Instructor logs in successfully (200)',
      loginInst2.status === 200 && !!inst2Token,
      `status: ${loginInst2.status}`
    );

    // -----------------------------------------------------------------
    // 6. ROLE-BASED ACCESS CONTROL (403 FORBIDDEN)
    // -----------------------------------------------------------------
    const stuToInstDash = await req('/instructor/dashboard', { method: 'GET' }, stuAToken);
    record('Role Barriers', 'Student blocked from GET /api/instructor/dashboard (403)',
      stuToInstDash.status === 403,
      `status: ${stuToInstDash.status}`
    );

    const stuToCreateAsg = await req('/assignments', {
      method: 'POST',
      body: JSON.stringify({ title: 'Illegal Asg', course: 'CS' })
    }, stuAToken);
    record('Role Barriers', 'Student blocked from POST /api/assignments (403)',
      stuToCreateAsg.status === 403,
      `status: ${stuToCreateAsg.status}`
    );

    const stuToReports = await req('/submissions/reports', { method: 'GET' }, stuAToken);
    record('Role Barriers', 'Student blocked from GET /api/submissions/reports (403)',
      stuToReports.status === 403,
      `status: ${stuToReports.status}`
    );

    const stuToPairwise = await req('/submissions/reports/pairwise', { method: 'GET' }, stuAToken);
    record('Role Barriers', 'Student blocked from GET /api/submissions/reports/pairwise (403)',
      stuToPairwise.status === 403,
      `status: ${stuToPairwise.status}`
    );

    const stuToGrade = await req('/submissions/000000000000000000000000/grade', {
      method: 'PATCH',
      body: JSON.stringify({ marks: 50 })
    }, stuAToken);
    record('Role Barriers', 'Student blocked from PATCH /api/submissions/:id/grade (403)',
      stuToGrade.status === 403,
      `status: ${stuToGrade.status}`
    );

    const stuToSettings = await req('/settings', {
      method: 'PUT',
      body: JSON.stringify({ ngramSize: 4 })
    }, stuAToken);
    record('Role Barriers', 'Student blocked from PUT /api/settings (403)',
      stuToSettings.status === 403,
      `status: ${stuToSettings.status}`
    );

    const instToStuDash = await req('/student/dashboard', { method: 'GET' }, inst1Token);
    record('Role Barriers', 'Instructor blocked from GET /api/student/dashboard (403)',
      instToStuDash.status === 403,
      `status: ${instToStuDash.status}`
    );

    const instToSubmit = await req('/submissions', {
      method: 'POST',
      body: JSON.stringify({ assignment: '000000000000000000000000', text: 'Illegal submission text' })
    }, inst1Token);
    record('Role Barriers', 'Instructor blocked from POST /api/submissions (403)',
      instToSubmit.status === 403,
      `status: ${instToSubmit.status}`
    );

    const instToMySubs = await req('/submissions/my', { method: 'GET' }, inst1Token);
    record('Role Barriers', 'Instructor blocked from GET /api/submissions/my (403)',
      instToMySubs.status === 403,
      `status: ${instToMySubs.status}`
    );

    // -----------------------------------------------------------------
    // 7. ASSIGNMENT CRUD & DELETION SAFETY
    // -----------------------------------------------------------------
    const asgInvalid = await req('/assignments', {
      method: 'POST',
      body: JSON.stringify({ title: 'Missing Course' })
    }, inst1Token);
    record('Assignment CRUD', 'Rejects assignment missing required course (400)',
      asgInvalid.status === 400,
      `status: ${asgInvalid.status}`
    );

    // Create Assignment 1 (Instructor 1)
    const futureAsg1Due = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    const asg1 = await req('/assignments', {
      method: 'POST',
      body: JSON.stringify({
        title: `Algorithms Test ${runId}`,
        course: 'Computer Science',
        description: 'Explain sorting and search algorithms with time complexity.',
        dueDate: futureAsg1Due,
        maxMarks: 50,
        minWords: 20
      })
    }, inst1Token);
    const asg1Id = asg1.body.data?._id;
    if (asg1Id) createdAssignmentIds.push(asg1Id);
    record('Assignment CRUD', 'Instructor 1 creates assignment successfully (201)',
      asg1.status === 201 && !!asg1Id,
      `status: ${asg1.status}, id: ${asg1Id}`
    );

    // Create Temporary Assignment 2 for Deletion Testing
    const futureTempDue = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
    const asgTemp = await req('/assignments', {
      method: 'POST',
      body: JSON.stringify({
        title: `Temp Assignment ${runId}`,
        course: 'Software Testing',
        description: 'To be deleted cleanly without submissions.',
        dueDate: futureTempDue,
        maxMarks: 20
      })
    }, inst1Token);
    const asgTempId = asgTemp.body.data?._id;
    if (asgTempId) createdAssignmentIds.push(asgTempId);
    record('Assignment CRUD', 'Instructor 1 creates temporary assignment (201)',
      asgTemp.status === 201 && !!asgTempId,
      `status: ${asgTemp.status}`
    );

    // Test Deletion: Student blocked
    const delByStudent = await req(`/assignments/${asgTempId}`, { method: 'DELETE' }, stuAToken);
    record('Assignment Deletion', 'Student blocked from deleting assignment (403)',
      delByStudent.status === 403,
      `status: ${delByStudent.status}`
    );

    // Test Deletion: Non-owner Instructor blocked
    const delByNonOwner = await req(`/assignments/${asgTempId}`, { method: 'DELETE' }, inst2Token);
    record('Assignment Deletion', 'Non-owner Instructor blocked from deleting assignment (403)',
      delByNonOwner.status === 403,
      `status: ${delByNonOwner.status}`
    );

    // Test Deletion: Invalid ID format (400)
    const delBadId = await req('/assignments/invalid-id-format', { method: 'DELETE' }, inst1Token);
    record('Assignment Deletion', 'Rejects invalid assignment ID format (400)',
      delBadId.status === 400,
      `status: ${delBadId.status}`
    );

    // Test Deletion: Non-existent ID (404)
    const delNotFound = await req('/assignments/000000000000000000000000', { method: 'DELETE' }, inst1Token);
    record('Assignment Deletion', 'Returns 404 for non-existent assignment',
      delNotFound.status === 404,
      `status: ${delNotFound.status}`
    );

    // Test Deletion: Owner deletes empty assignment successfully (200)
    const delSuccess = await req(`/assignments/${asgTempId}`, { method: 'DELETE' }, inst1Token);
    record('Assignment Deletion', 'Owner deletes empty assignment successfully (200)',
      delSuccess.status === 200 && delSuccess.body.success === true,
      `status: ${delSuccess.status}`
    );

    // -----------------------------------------------------------------
    // 8. SUBMISSIONS & SIMILARITY FLOW
    // -----------------------------------------------------------------
    const subShort = await req('/submissions', {
      method: 'POST',
      body: JSON.stringify({
        assignment: asg1Id,
        text: 'Too short text phrase.'
      })
    }, stuAToken);
    record('Submissions', 'Rejects submission under minimum word count (400)',
      subShort.status === 400,
      `status: ${subShort.status}`
    );

    const essayA = "Distributed systems require consensus algorithms to maintain consistency across independent nodes. The Raft and Paxos protocols provide fault tolerance and leader election mechanisms for distributed databases and replicated state machines.";
    const subA = await req('/submissions', {
      method: 'POST',
      body: JSON.stringify({
        assignment: asg1Id,
        filename: 'alpha_essay.txt',
        text: essayA
      })
    }, stuAToken);
    const subAId = subA.body.submission?._id;
    if (subAId) createdSubmissionIds.push(subAId);
    record('Submissions', 'Student Alpha submits coursework successfully (201)',
      subA.status === 201 && !!subAId,
      `status: ${subA.status}, id: ${subAId}`
    );

    // Student B submits highly similar essay
    const essayB = "Distributed systems require consensus algorithms to maintain consistency across independent nodes. The Raft and Paxos protocols provide fault tolerance and leader election mechanisms for distributed databases and replicated state machines.";
    const subB = await req('/submissions', {
      method: 'POST',
      body: JSON.stringify({
        assignment: asg1Id,
        filename: 'beta_essay.txt',
        text: essayB
      })
    }, stuBToken);
    const subBId = subB.body.submission?._id;
    if (subBId) createdSubmissionIds.push(subBId);
    record('Submissions', 'Student Beta submits coursework and similarity analysis triggers (201)',
      subB.status === 201 && !!subBId && subB.body.analysis?.maxSimilarity === 100,
      `status: ${subB.status}, similarity: ${subB.body.analysis?.maxSimilarity}%`
    );

    // Verify deletion protection when submissions exist
    const delWithSubs = await req(`/assignments/${asg1Id}`, { method: 'DELETE' }, inst1Token);
    record('Assignment Deletion', 'Prevents deleting assignment that has active student submissions (400)',
      delWithSubs.status === 400 && delWithSubs.body.message.includes('existing student submission'),
      `status: ${delWithSubs.status}, msg: "${delWithSubs.body.message}"`
    );

    // -----------------------------------------------------------------
    // 9. SUBMISSION PRIVACY & OWNERSHIP BARRIERS
    // -----------------------------------------------------------------
    const crossStudent = await req(`/submissions/${subBId}`, { method: 'GET' }, stuAToken);
    record('Privacy Barrier', 'Student Alpha blocked from viewing Student Beta submission (403)',
      crossStudent.status === 403,
      `status: ${crossStudent.status}`
    );

    const ownSub = await req(`/submissions/${subAId}`, { method: 'GET' }, stuAToken);
    record('Privacy Barrier', 'Student Alpha can view own submission details (200)',
      ownSub.status === 200 && ownSub.body.submission?._id === subAId,
      `status: ${ownSub.status}`
    );

    const crossInstSub = await req(`/submissions/${subAId}`, { method: 'GET' }, inst2Token);
    record('Ownership Barrier', 'Non-owning Instructor blocked from viewing submission (403)',
      crossInstSub.status === 403,
      `status: ${crossInstSub.status}`
    );

    const ownerInstSub = await req(`/submissions/${subAId}`, { method: 'GET' }, inst1Token);
    record('Ownership Barrier', 'Owning Instructor can view submission and full text (200)',
      ownerInstSub.status === 200 && !!ownerInstSub.body.submission?.text,
      `status: ${ownerInstSub.status}`
    );

    // Test student-only submission editing
    const instEditSub = await req(`/submissions/${subAId}`, {
      method: 'PATCH',
      body: JSON.stringify({ text: 'Instructor attempting to overwrite student text' })
    }, inst1Token);
    record('Integrity Barrier', 'Instructor blocked from modifying student submission text (403)',
      instEditSub.status === 403,
      `status: ${instEditSub.status}`
    );

    // -----------------------------------------------------------------
    // 10. GRADING & FEEDBACK WORKFLOW
    // -----------------------------------------------------------------
    const crossInstGrade = await req(`/submissions/${subAId}/grade`, {
      method: 'PATCH',
      body: JSON.stringify({ marks: 40, feedback: 'Non-owner grade' })
    }, inst2Token);
    record('Grading Ownership', 'Non-owning Instructor blocked from grading submission (403)',
      crossInstGrade.status === 403,
      `status: ${crossInstGrade.status}`
    );

    const gradeTooHigh = await req(`/submissions/${subAId}/grade`, {
      method: 'PATCH',
      body: JSON.stringify({ marks: 999, feedback: 'Over max' })
    }, inst1Token);
    record('Grading Validation', 'Rejects marks exceeding assignment maxMarks (400)',
      gradeTooHigh.status === 400,
      `status: ${gradeTooHigh.status}`
    );

    const gradeNeg = await req(`/submissions/${subAId}/grade`, {
      method: 'PATCH',
      body: JSON.stringify({ marks: -10 })
    }, inst1Token);
    record('Grading Validation', 'Rejects negative marks (400)',
      gradeNeg.status === 400,
      `status: ${gradeNeg.status}`
    );

    const validGrade = await req(`/submissions/${subAId}/grade`, {
      method: 'PATCH',
      body: JSON.stringify({ marks: 45, feedback: 'Excellent explanation of consensus protocols.', status: 'graded' })
    }, inst1Token);
    record('Grading Workflow', 'Owning Instructor saves marks and feedback successfully (200)',
      validGrade.status === 200 && validGrade.body.submission?.marks === 45,
      `status: ${validGrade.status}`
    );

    // After grading, student should not be able to mutate the submission
    const studentEditGraded = await req(`/submissions/${subAId}`, {
      method: 'PATCH',
      body: JSON.stringify({ text: 'Student trying to change text after graded' })
    }, stuAToken);
    record('Academic Integrity', 'Student blocked from modifying already-graded submission (400)',
      studentEditGraded.status === 400,
      `status: ${studentEditGraded.status}`
    );

    // -----------------------------------------------------------------
    // 11. INSTRUCTOR SCOPED REPORTS
    // -----------------------------------------------------------------
    const reportsInst1 = await req('/submissions/reports', { method: 'GET' }, inst1Token);
    record('Scoped Reports', 'Instructor 1 reports contain their submissions',
      reportsInst1.status === 200 && reportsInst1.body.submissions.some(s => s._id === subAId),
      `count: ${reportsInst1.body.submissions?.length}`
    );

    const reportsInst2 = await req('/submissions/reports', { method: 'GET' }, inst2Token);
    record('Scoped Reports', 'Instructor 2 reports do NOT leak Instructor 1 submissions',
      reportsInst2.status === 200 && !reportsInst2.body.submissions.some(s => s._id === subAId),
      `count: ${reportsInst2.body.submissions?.length}`
    );

    // -----------------------------------------------------------------
    // 12. SETTINGS API
    // -----------------------------------------------------------------
    const getSettings = await req('/settings', { method: 'GET' }, inst1Token);
    record('Settings API', 'GET /api/settings retrieves global analysis config (200)',
      getSettings.status === 200 && !!getSettings.body.settings,
      `threshold: ${getSettings.body.settings?.similarityThreshold}%`
    );

    const putBadSettings = await req('/settings', {
      method: 'PUT',
      body: JSON.stringify({ similarityThreshold: 150 })
    }, inst1Token);
    record('Settings API', 'PUT /api/settings rejects threshold > 100 (400)',
      putBadSettings.status === 400,
      `status: ${putBadSettings.status}`
    );

    const putValidSettings = await req('/settings', {
      method: 'PUT',
      body: JSON.stringify({ ngramSize: 3, similarityThreshold: 35, minimumWords: 20 })
    }, inst1Token);
    record('Settings API', 'PUT /api/settings updates threshold and n-gram size (200)',
      putValidSettings.status === 200 && putValidSettings.body.settings?.similarityThreshold === 35,
      `threshold: ${putValidSettings.body.settings?.similarityThreshold}%`
    );

    // -----------------------------------------------------------------
    // 13. USER PROFILE API
    // -----------------------------------------------------------------
    const getProf = await req('/auth/profile', { method: 'GET' }, stuAToken);
    record('Profile API', 'GET /api/auth/profile returns user profile data (200)',
      getProf.status === 200 && getProf.body.data?.name === 'Student Alpha',
      `name: ${getProf.body.data?.name}`
    );

    const updateBadProf = await req('/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify({ role: 'instructor' }) // Privilege escalation attempt
    }, stuAToken);
    record('Profile API', 'Rejects unauthorized role escalation attempts (400)',
      updateBadProf.status === 400,
      `status: ${updateBadProf.status}`
    );

    const updateGoodProf = await req('/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify({ name: 'Alpha S. Researcher', profileImageUrl: 'https://example.com/avatar.png' })
    }, stuAToken);
    record('Profile API', 'Updates user display name and avatar (200)',
      updateGoodProf.status === 200 && updateGoodProf.body.data?.name === 'Alpha S. Researcher',
      `name: ${updateGoodProf.body.data?.name}`
    );

    // -----------------------------------------------------------------
    // 14. ERROR HANDLING & UNKNOWN ROUTES
    // -----------------------------------------------------------------
    const badJson = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{ broken json '
    });
    const badJsonBody = await badJson.json();
    record('Error Handling', 'Malformed JSON returns clean JSON error without stack leak (400)',
      badJson.status === 400 && badJsonBody.message === 'Invalid JSON payload received',
      `status: ${badJson.status}, msg: "${badJsonBody.message}"`
    );

    const unknownRoute = await req('/nonexistent/api/route', { method: 'GET' });
    record('Error Handling', 'Unknown route returns clean 404 JSON response',
      unknownRoute.status === 404 && unknownRoute.body.success === false,
      `status: ${unknownRoute.status}`
    );

    // -----------------------------------------------------------------
    // 15. SIMILARITY REPORT MODEL & ASSIGNMENT-WISE REPORT API
    // -----------------------------------------------------------------
    const emptyPairs = await getPairwiseComparisons([]);
    record('Similarity Service', 'getPairwiseComparisons([]) returns empty array without leaking submissions',
      Array.isArray(emptyPairs) && emptyPairs.length === 0,
      `length: ${emptyPairs.length}`
    );

    const unauthReport = await req(`/assignments/${asg1Id}/similarity-report`, { method: 'GET' });
    record('Report Auth Guard', 'Unauthenticated GET /api/assignments/:id/similarity-report blocked (401)',
      unauthReport.status === 401,
      `status: ${unauthReport.status}`
    );

    const stuReport = await req(`/assignments/${asg1Id}/similarity-report`, { method: 'GET' }, stuAToken);
    record('Report Role Barrier', 'Student blocked from GET /api/assignments/:id/similarity-report (403)',
      stuReport.status === 403,
      `status: ${stuReport.status}`
    );

    const otherInstReport = await req(`/assignments/${asg1Id}/similarity-report`, { method: 'GET' }, inst2Token);
    record('Report Ownership', 'Non-owning Instructor blocked from GET /api/assignments/:id/similarity-report (403)',
      otherInstReport.status === 403,
      `status: ${otherInstReport.status}`
    );

    const invalidIdReport = await req('/assignments/not-a-valid-id/similarity-report', { method: 'GET' }, inst1Token);
    record('Report Validation', 'Rejects invalid assignment ID format (400)',
      invalidIdReport.status === 400,
      `status: ${invalidIdReport.status}`
    );

    const missingIdReport = await req('/assignments/000000000000000000000000/similarity-report', { method: 'GET' }, inst1Token);
    record('Report Validation', 'Returns 404 for non-existent assignment',
      missingIdReport.status === 404,
      `status: ${missingIdReport.status}`
    );

    // Empty assignment report
    const emptyAsg = await req('/assignments', {
      method: 'POST',
      body: JSON.stringify({
        title: `Empty Report Assignment ${runId}`,
        course: 'Computer Science',
        description: 'Assignment with no submissions yet.',
        maxMarks: 100
      })
    }, inst1Token);
    const emptyAsgId = emptyAsg.body.data?._id;
    if (emptyAsgId) createdAssignmentIds.push(emptyAsgId);

    const emptyAsgReport = await req(`/assignments/${emptyAsgId}/similarity-report`, { method: 'GET' }, inst1Token);
    const savedEmptyDoc = await SimilarityReport.findOne({ assignment: emptyAsgId }).lean();
    record('Similarity Report', 'Generates and persists empty report for assignment with 0 submissions (200)',
      emptyAsgReport.status === 200 &&
      emptyAsgReport.body.report?.totalSubmissions === 0 &&
      emptyAsgReport.body.report?.totalPairs === 0 &&
      emptyAsgReport.body.report?.flaggedPairsCount === 0 &&
      Array.isArray(emptyAsgReport.body.report?.flaggedPairs) &&
      emptyAsgReport.body.report.flaggedPairs.length === 0 &&
      !!savedEmptyDoc,
      `status: ${emptyAsgReport.status}, persisted: ${!!savedEmptyDoc}`
    );

    // Matching submissions persisted on asg1Id
    const asg1Report = await req(`/assignments/${asg1Id}/similarity-report`, { method: 'GET' }, inst1Token);
    const savedAsg1Doc = await SimilarityReport.findOne({ assignment: asg1Id }).lean();
    const savedPairDocs = await SimilarityReportPair.find({ assignment: asg1Id }).lean();
    record('Similarity Report', 'Returns flagged pair for two students with matching submissions and persists in MongoDB (200)',
      asg1Report.status === 200 &&
      asg1Report.body.report?.totalSubmissions === 2 &&
      asg1Report.body.report?.totalPairs === 1 &&
      asg1Report.body.report?.flaggedPairsCount === 1 &&
      asg1Report.body.report?.highestSimilarity === 100 &&
      asg1Report.body.report?.flaggedPairs?.[0]?.student1?.name &&
      asg1Report.body.report?.flaggedPairs?.[0]?.student2?.name &&
      !!savedAsg1Doc &&
      savedPairDocs.length === 1,
      `flaggedPairs: ${asg1Report.body.report?.flaggedPairsCount}, highest: ${asg1Report.body.report?.highestSimilarity}%`
    );

    // Same student submits a second time on asg1Id -> same-student pair excluded
    const subB2 = await req('/submissions', {
      method: 'POST',
      body: JSON.stringify({
        assignment: asg1Id,
        filename: 'beta_essay_v2.txt',
        text: essayB
      })
    }, stuBToken);
    const subB2Id = subB2.body.submission?._id;
    if (subB2Id) createdSubmissionIds.push(subB2Id);

    const asg1ReportAfterB2 = await req(`/assignments/${asg1Id}/similarity-report`, { method: 'GET' }, inst1Token);
    record('Similarity Report', 'Excludes same-student pairs when a student has multiple submissions on the same assignment',
      asg1ReportAfterB2.status === 200 &&
      asg1ReportAfterB2.body.report?.totalSubmissions === 3 &&
      asg1ReportAfterB2.body.report?.totalPairs === 2 &&
      asg1ReportAfterB2.body.report?.allPairs?.every(p => String(p.student1?._id) !== String(p.student2?._id)),
      `submissions: ${asg1ReportAfterB2.body.report?.totalSubmissions}, pairs: ${asg1ReportAfterB2.body.report?.totalPairs}`
    );

    // Threshold change + submission edit refresh stale report
    await req('/settings', {
      method: 'PUT',
      body: JSON.stringify({ ngramSize: 3, similarityThreshold: 30, minimumMatchingNGrams: 3, minimumWords: 20 })
    }, inst1Token);

    const threshAsg = await req('/assignments', {
      method: 'POST',
      body: JSON.stringify({
        title: `Threshold Refresh Test ${runId}`,
        course: 'Software Engineering',
        maxMarks: 100,
        minWords: 20
      })
    }, inst1Token);
    const threshAsgId = threshAsg.body.data?._id;
    if (threshAsgId) createdAssignmentIds.push(threshAsgId);

    const partialShared = 'distributed systems use consensus protocols to replicate logs across multiple nodes reliably while maintaining';
    const partialTextA = `${partialShared} strict linearizability guarantees for every client write operation today`;
    const partialTextB = `${partialShared} high availability guarantees during unexpected network partition events now`;

    const threshSubA = await req('/submissions', {
      method: 'POST',
      body: JSON.stringify({ assignment: threshAsgId, filename: 'thresh_a.txt', text: partialTextA })
    }, stuAToken);
    const threshSubAId = threshSubA.body.submission?._id;
    if (threshSubAId) createdSubmissionIds.push(threshSubAId);

    const threshSubB = await req('/submissions', {
      method: 'POST',
      body: JSON.stringify({ assignment: threshAsgId, filename: 'thresh_b.txt', text: partialTextB })
    }, stuBToken);
    const threshSubBId = threshSubB.body.submission?._id;
    if (threshSubBId) createdSubmissionIds.push(threshSubBId);

    const reportLowThresh = await req(`/assignments/${threshAsgId}/similarity-report`, { method: 'GET' }, inst1Token);
    record('Threshold Refresh', 'Partial match flagged when threshold is 30% (200)',
      reportLowThresh.status === 200 &&
      reportLowThresh.body.report?.flaggedPairsCount === 1 &&
      reportLowThresh.body.report?.highestSimilarity > 30 &&
      reportLowThresh.body.report?.highestSimilarity < 60,
      `similarity: ${reportLowThresh.body.report?.highestSimilarity}%, flagged: ${reportLowThresh.body.report?.flaggedPairsCount}`
    );

    const putThresh60 = await req('/settings', {
      method: 'PUT',
      body: JSON.stringify({ similarityThreshold: 60 })
    }, inst1Token);

    const [subAAfter60, subBAfter60, gradedSubAAfter60, directReportAfter60] = await Promise.all([
      Submission.findById(threshSubAId).lean(),
      Submission.findById(threshSubBId).lean(),
      Submission.findById(subAId).lean(),
      SimilarityReport.findOne({ assignment: threshAsgId }).lean()
    ]);

    record('Settings Sync', 'PUT /api/settings (60%) immediately updates Submission flags, status, and SimilarityReport in MongoDB',
      putThresh60.status === 200 &&
      subAAfter60?.flagged === false &&
      subAAfter60?.status === 'submitted' &&
      subBAfter60?.flagged === false &&
      subBAfter60?.status === 'submitted' &&
      gradedSubAAfter60?.status === 'graded' &&
      directReportAfter60?.similarityThreshold === 60 &&
      directReportAfter60?.flaggedPairsCount === 0,
      `subA.flagged: ${subAAfter60?.flagged}, subA.status: ${subAAfter60?.status}, graded.status: ${gradedSubAAfter60?.status}, report.flaggedPairs: ${directReportAfter60?.flaggedPairsCount}`
    );

    const reportHighThresh = await req(`/assignments/${threshAsgId}/similarity-report`, { method: 'GET' }, inst1Token);
    record('Threshold Refresh', 'GET similarity-report reflects updated threshold 60% and unflagged pair',
      reportHighThresh.status === 200 &&
      reportHighThresh.body.report?.similarityThreshold === 60 &&
      reportHighThresh.body.report?.flaggedPairsCount === 0 &&
      reportHighThresh.body.report?.allPairs?.[0]?.flagged === false,
      `threshold: ${reportHighThresh.body.report?.similarityThreshold}%, flagged: ${reportHighThresh.body.report?.flaggedPairsCount}`
    );

    const putThresh30Again = await req('/settings', {
      method: 'PUT',
      body: JSON.stringify({ similarityThreshold: 30 })
    }, inst1Token);

    const [subAAfter30, subBAfter30, directReportAfter30] = await Promise.all([
      Submission.findById(threshSubAId).lean(),
      Submission.findById(threshSubBId).lean(),
      SimilarityReport.findOne({ assignment: threshAsgId }).lean()
    ]);

    record('Settings Sync', 'Lowering threshold back to 30% immediately re-flags Submission records and SimilarityReport',
      putThresh30Again.status === 200 &&
      subAAfter30?.flagged === true &&
      subAAfter30?.status === 'flagged' &&
      subBAfter30?.flagged === true &&
      subBAfter30?.status === 'flagged' &&
      directReportAfter30?.similarityThreshold === 30 &&
      directReportAfter30?.flaggedPairsCount === 1,
      `subA.flagged: ${subAAfter30?.flagged}, subA.status: ${subAAfter30?.status}, report.flaggedPairs: ${directReportAfter30?.flaggedPairsCount}`
    );

    // Editing a submission updates the assignment's SimilarityReport automatically
    const editThreshSubB = await req(`/submissions/${threshSubBId}`, {
      method: 'PATCH',
      body: JSON.stringify({ text: partialTextA })
    }, stuBToken);
    const reportAfterEdit = await req(`/assignments/${threshAsgId}/similarity-report`, { method: 'GET' }, inst1Token);
    record('Submission Edit Refresh', 'Editing submission refreshes assignment SimilarityReport to 100%',
      editThreshSubB.status === 200 &&
      reportAfterEdit.status === 200 &&
      reportAfterEdit.body.report?.highestSimilarity === 100 &&
      reportAfterEdit.body.report?.flaggedPairsCount === 1,
      `highest: ${reportAfterEdit.body.report?.highestSimilarity}%, flagged: ${reportAfterEdit.body.report?.flaggedPairsCount}`
    );

    // -----------------------------------------------------------------
    // 16. TRUNCATED REPORT PAGINATION (> 200 PAIRS) & DETERMINISTIC SORT
    // -----------------------------------------------------------------
    const bulkAsg = await req('/assignments', {
      method: 'POST',
      body: JSON.stringify({
        title: `Pagination Stress Assignment ${runId}`,
        course: 'Data Structures',
        maxMarks: 100,
        minWords: 20
      })
    }, inst1Token);
    const bulkAsgId = bulkAsg.body.data?._id;
    if (!bulkAsgId) {
      throw new Error(
        `Pagination stress assignment creation failed (status ${bulkAsg.status}: ${bulkAsg.body?.message || 'unknown error'})`
      );
    }
    createdAssignmentIds.push(bulkAsgId);

    // Create 23 students -> 23 * 22 / 2 = 253 cross-student pairs (> 200 embedded limit).
    // 4 students share exact text -> 6 flagged pairs at 100% similarity.
    // 19 students submit unique texts -> 247 unflagged pairs at 0% similarity.
    const bulkUsersPayload = [];
    for (let idx = 0; idx < 23; idx++) {
      bulkUsersPayload.push({
        name: `Bulk Student ${String(idx + 1).padStart(2, '0')}`,
        email: `bulk-${idx}-${runId}@test.invalid`,
        passwordHash: 'test-hash-not-used-for-login',
        role: 'student'
      });
    }
    const bulkUsers = await User.insertMany(bulkUsersPayload);
    bulkUsers.forEach(u => createdUserIds.push(u._id));

    const sharedBulkText = 'algorithms and data structures provide foundational building blocks for efficient software engineering across large scale distributed computer systems today';
    const bulkSubsPayload = bulkUsers.map((u, idx) => {
      const text = idx < 4
        ? sharedBulkText
        : Array.from({ length: 24 }, (_, w) => `u${idx}tok${w}x${runId.slice(0, 4)}`).join(' ');
      return {
        student: u._id,
        assignment: bulkAsgId,
        filename: `bulk_${idx + 1}.txt`,
        text,
        wordCount: text.split(/\s+/).length
      };
    });
    const bulkSubs = await Submission.insertMany(bulkSubsPayload);
    bulkSubs.forEach(s => createdSubmissionIds.push(s._id));

    const bulkPage2 = await req(
      `/assignments/${bulkAsgId}/similarity-report?allPage=2&allLimit=100`,
      { method: 'GET' },
      inst1Token
    );
    record('Truncated Pagination', 'More than 200 pairs triggers pairsTruncated and keeps flaggedPairs on page 1 when allPage=2',
      bulkPage2.status === 200 &&
      bulkPage2.body.report?.pairsTruncated === true &&
      bulkPage2.body.report?.totalPairs === 253 &&
      bulkPage2.body.report?.flaggedPairsCount === 6 &&
      bulkPage2.body.report?.allPairs?.length === 100 &&
      bulkPage2.body.report?.flaggedPairs?.length === 6 &&
      bulkPage2.body.report?.pagination?.totalPairs === 253 &&
      bulkPage2.body.report?.pagination?.totalFlaggedPairs === 6 &&
      bulkPage2.body.report?.pagination?.allPairs?.page === 2 &&
      bulkPage2.body.report?.pagination?.allPairs?.totalPages === 3 &&
      bulkPage2.body.report?.pagination?.allPairs?.hasMore === true &&
      bulkPage2.body.report?.pagination?.flaggedPairs?.page === 1 &&
      bulkPage2.body.report?.pagination?.flaggedPairs?.totalPages === 1 &&
      bulkPage2.body.report?.pagination?.flaggedPairs?.hasMore === false,
      `totalPairs: ${bulkPage2.body.report?.totalPairs}, allPairs.len: ${bulkPage2.body.report?.allPairs?.length}, flaggedPairs.len: ${bulkPage2.body.report?.flaggedPairs?.length}`
    );

    const bulkIndep = await req(
      `/assignments/${bulkAsgId}/similarity-report?allPage=3&allLimit=100&flaggedPage=2&flaggedLimit=4`,
      { method: 'GET' },
      inst1Token
    );
    record('Truncated Pagination', 'Independent pagination returns tail of allPairs (53) and page 2 of flaggedPairs (2)',
      bulkIndep.status === 200 &&
      bulkIndep.body.report?.allPairs?.length === 53 &&
      bulkIndep.body.report?.flaggedPairs?.length === 2 &&
      bulkIndep.body.report?.pagination?.allPairs?.page === 3 &&
      bulkIndep.body.report?.pagination?.allPairs?.hasMore === false &&
      bulkIndep.body.report?.pagination?.flaggedPairs?.page === 2 &&
      bulkIndep.body.report?.pagination?.flaggedPairs?.totalPages === 2 &&
      bulkIndep.body.report?.pagination?.flaggedPairs?.hasMore === false,
      `allPairs.len: ${bulkIndep.body.report?.allPairs?.length}, flaggedPairs.len: ${bulkIndep.body.report?.flaggedPairs?.length}`
    );

    // Deterministic ordering for equal similarity scores across repeated calls and pages
    const [detRun1P1, detRun2P1, detRun1P2] = await Promise.all([
      req(`/assignments/${bulkAsgId}/similarity-report?allPage=1&allLimit=50&flaggedPage=1&flaggedLimit=3`, { method: 'GET' }, inst1Token),
      req(`/assignments/${bulkAsgId}/similarity-report?allPage=1&allLimit=50&flaggedPage=1&flaggedLimit=3`, { method: 'GET' }, inst1Token),
      req(`/assignments/${bulkAsgId}/similarity-report?allPage=1&allLimit=50&flaggedPage=2&flaggedLimit=3`, { method: 'GET' }, inst1Token)
    ]);

    const pairKey = p => `${p.submission1?._id || p.submission1}:${p.submission2?._id || p.submission2}`;
    const r1AllKeys = (detRun1P1.body.report?.allPairs || []).map(pairKey);
    const r2AllKeys = (detRun2P1.body.report?.allPairs || []).map(pairKey);
    const fPage1Keys = (detRun1P1.body.report?.flaggedPairs || []).map(pairKey);
    const fPage2Keys = (detRun1P2.body.report?.flaggedPairs || []).map(pairKey);
    const combinedFlaggedKeys = new Set([...fPage1Keys, ...fPage2Keys]);

    record('Deterministic Ordering', 'Equal similarity scores (100% and 0%) maintain deterministic pagination order across calls',
      r1AllKeys.length === 50 &&
      JSON.stringify(r1AllKeys) === JSON.stringify(r2AllKeys) &&
      fPage1Keys.length === 3 &&
      fPage2Keys.length === 3 &&
      combinedFlaggedKeys.size === 6,
      `page1+page2 unique flagged: ${combinedFlaggedKeys.size}, equal-order match: ${JSON.stringify(r1AllKeys) === JSON.stringify(r2AllKeys)}`
    );

    // -----------------------------------------------------------------
    // 17. STRICT DEADLINE VALIDATION
    // -----------------------------------------------------------------
    const deadlineText = 'Strict deadline validation ensures academic submissions close precisely when the server clock reaches the configured due date and time.';

    // 17a. Submission before deadline: allowed
    const beforeDeadlineIso = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    const beforeAsg = await req('/assignments', {
      method: 'POST',
      body: JSON.stringify({
        title: `Before Deadline Assignment ${runId}`,
        course: 'Algorithms',
        dueDate: beforeDeadlineIso,
        maxMarks: 100,
        minWords: 10
      })
    }, inst1Token);
    const beforeAsgId = beforeAsg.body.data?._id;
    if (beforeAsgId) createdAssignmentIds.push(beforeAsgId);

    const subBeforeDeadline = await req('/submissions', {
      method: 'POST',
      body: JSON.stringify({
        assignment: beforeAsgId,
        filename: 'before_deadline.txt',
        text: deadlineText
      })
    }, stuAToken);
    const subBeforeDeadlineId = subBeforeDeadline.body.submission?._id;
    if (subBeforeDeadlineId) createdSubmissionIds.push(subBeforeDeadlineId);
    record('Deadline Validation', 'Submission before deadline is allowed (201)',
      subBeforeDeadline.status === 201 &&
      !!subBeforeDeadlineId &&
      isDeadlinePassed(beforeDeadlineIso, new Date(beforeDeadlineIso).getTime() - 1) === false,
      `status: ${subBeforeDeadline.status}`
    );

    // 17b. Submission after deadline: rejected (even if request includes spoofed client timestamp)
    const pastDeadlineIso = new Date(Date.now() - 60 * 1000).toISOString();
    const pastAsg = await req('/assignments', {
      method: 'POST',
      body: JSON.stringify({
        title: `Past Deadline Assignment ${runId}`,
        course: 'Algorithms',
        dueDate: pastDeadlineIso,
        maxMarks: 100,
        minWords: 10
      })
    }, inst1Token);
    const pastAsgId = pastAsg.body.data?._id;
    if (pastAsgId) createdAssignmentIds.push(pastAsgId);

    const subAfterDeadline = await req('/submissions', {
      method: 'POST',
      body: JSON.stringify({
        assignment: pastAsgId,
        filename: 'after_deadline.txt',
        text: deadlineText,
        submittedAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
        currentTime: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
      })
    }, stuAToken);
    if (subAfterDeadline.body.submission?._id) {
      createdSubmissionIds.push(subAfterDeadline.body.submission._id);
    }
    record('Deadline Validation', 'Submission after deadline is rejected with HTTP 400 and ignores client clock fields',
      subAfterDeadline.status === 400 &&
      subAfterDeadline.body.success === false &&
      subAfterDeadline.body.message === DEADLINE_PASSED_MESSAGE &&
      isDeadlinePassed(pastDeadlineIso, new Date(pastDeadlineIso).getTime() + 1) === true,
      `status: ${subAfterDeadline.status}, msg: "${subAfterDeadline.body.message}"`
    );

    // Updating an existing submission after the deadline closes is also rejected
    await req(`/assignments/${beforeAsgId}`, {
      method: 'PUT',
      body: JSON.stringify({ dueDate: pastDeadlineIso })
    }, inst1Token);
    const editAfterDeadline = await req(`/submissions/${subBeforeDeadlineId}`, {
      method: 'PATCH',
      body: JSON.stringify({ text: `${deadlineText} edited after close.` })
    }, stuAToken);
    record('Deadline Validation', 'Submission update after deadline is rejected with HTTP 400',
      editAfterDeadline.status === 400 &&
      editAfterDeadline.body.success === false &&
      editAfterDeadline.body.message === DEADLINE_PASSED_MESSAGE,
      `status: ${editAfterDeadline.status}, msg: "${editAfterDeadline.body.message}"`
    );

    // 17c. Submission exactly at deadline: rejected
    const exactDeadlineMs = new Date(pastDeadlineIso).getTime();
    const createMockRes = () => {
      const resObj = { statusCode: 200, body: null };
      resObj.status = (code) => {
        resObj.statusCode = code;
        return resObj;
      };
      resObj.json = (payload) => {
        resObj.body = payload;
        return resObj;
      };
      return resObj;
    };
    const originalDateNow = Date.now;
    let exactCreateRes;
    let exactUpdateRes;
    try {
      Date.now = () => exactDeadlineMs;
      exactCreateRes = createMockRes();
      await createSubmission(
        {
          user: { id: regStuA.body.data.id, role: 'student' },
          body: {
            assignment: pastAsgId,
            filename: 'exact_deadline.txt',
            text: deadlineText
          }
        },
        exactCreateRes
      );
      exactUpdateRes = createMockRes();
      await updateSubmission(
        {
          params: { id: subBeforeDeadlineId },
          user: { id: regStuA.body.data.id, role: 'student' },
          body: {
            text: `${deadlineText} exact deadline edit.`
          }
        },
        exactUpdateRes
      );
    } finally {
      Date.now = originalDateNow;
    }
    record('Deadline Validation', 'Submission and update exactly at deadline are rejected with HTTP 400',
      isDeadlinePassed(pastDeadlineIso, exactDeadlineMs) === true &&
      exactCreateRes.statusCode === 400 &&
      exactCreateRes.body?.success === false &&
      exactCreateRes.body?.message === DEADLINE_PASSED_MESSAGE &&
      exactUpdateRes.statusCode === 400 &&
      exactUpdateRes.body?.success === false &&
      exactUpdateRes.body?.message === DEADLINE_PASSED_MESSAGE,
      `createStatus: ${exactCreateRes.statusCode}, updateStatus: ${exactUpdateRes.statusCode}`
    );

    // 17d. Assignment without due date: existing behavior preserved
    const noDueAsg = await req('/assignments', {
      method: 'POST',
      body: JSON.stringify({
        title: `No Due Date Assignment ${runId}`,
        course: 'Algorithms',
        dueDate: null,
        maxMarks: 100,
        minWords: 10
      })
    }, inst1Token);
    const noDueAsgId = noDueAsg.body.data?._id;
    if (noDueAsgId) createdAssignmentIds.push(noDueAsgId);

    const subNoDue = await req('/submissions', {
      method: 'POST',
      body: JSON.stringify({
        assignment: noDueAsgId,
        filename: 'no_due_date.txt',
        text: deadlineText
      })
    }, stuAToken);
    const subNoDueId = subNoDue.body.submission?._id;
    if (subNoDueId) createdSubmissionIds.push(subNoDueId);
    record('Deadline Validation', 'Assignment without due date preserves existing submission behavior (201)',
      subNoDue.status === 201 &&
      !!subNoDueId &&
      isDeadlinePassed(null) === false &&
      isDeadlinePassed(undefined) === false &&
      isDeadlinePassed('') === false,
      `status: ${subNoDue.status}, serverTimeProvided: ${!!noDueAsg.body.data}`
    );

    // Verify GET /api/assignments and GET /api/assignments/:id expose serverTime
    const [asgListMeta, asgOneMeta] = await Promise.all([
      req('/assignments', { method: 'GET' }, stuAToken),
      req(`/assignments/${noDueAsgId}`, { method: 'GET' }, stuAToken)
    ]);
    record('Deadline Validation', 'Assignment endpoints expose valid serverTime for clock-skew-safe UI',
      asgListMeta.status === 200 &&
      !Number.isNaN(Date.parse(asgListMeta.body.serverTime)) &&
      asgOneMeta.status === 200 &&
      !Number.isNaN(Date.parse(asgOneMeta.body.serverTime)),
      `listServerTime: ${asgListMeta.body.serverTime}`
    );

    // -----------------------------------------------------------------
    // 18. INSTRUCTOR FEEDBACK SYSTEM
    // -----------------------------------------------------------------
    const unauthFbList = await req('/feedback/my', { method: 'GET' });
    const unauthFbPut = await req(`/feedback/submission/${subNoDueId}`, {
      method: 'PUT',
      body: JSON.stringify({ writtenFeedback: 'Unauthenticated feedback' })
    });
    record('Feedback Auth Guard', 'Unauthenticated requests to feedback endpoints are blocked (401)',
      unauthFbList.status === 401 && unauthFbPut.status === 401,
      `listStatus: ${unauthFbList.status}, putStatus: ${unauthFbPut.status}`
    );

    // Initial feedback status is Pending Feedback
    const initialFb = await req(`/feedback/submission/${subNoDueId}`, { method: 'GET' }, stuAToken);
    record('Feedback Status', 'New submission reports Pending Feedback before instructor review',
      initialFb.status === 200 &&
      initialFb.body.feedbackStatus === 'Pending Feedback' &&
      initialFb.body.feedback === null,
      `status: ${initialFb.body.feedbackStatus}`
    );

    // Student cannot create/edit feedback via feedback API or overwrite via submission update
    const stuPutFb = await req(`/feedback/submission/${subNoDueId}`, {
      method: 'PUT',
      body: JSON.stringify({ writtenFeedback: 'Student self-feedback attempt' })
    }, stuAToken);
    const stuOverwriteSub = await req(`/submissions/${subNoDueId}`, {
      method: 'PATCH',
      body: JSON.stringify({
        filename: 'no_due_date_renamed.txt',
        feedback: 'Spoofed instructor feedback',
        feedbackStatus: 'Feedback Provided',
        marks: 100
      })
    }, stuAToken);
    const subAfterSpoof = await Submission.findById(subNoDueId).lean();
    record('Feedback Role Barrier', 'Students cannot create feedback or overwrite feedback/marks via submission PATCH',
      stuPutFb.status === 403 &&
      stuOverwriteSub.status === 200 &&
      !subAfterSpoof?.feedback &&
      subAfterSpoof?.marks === null &&
      subAfterSpoof?.feedbackStatus === 'Pending Feedback',
      `putStatus: ${stuPutFb.status}, storedFeedback: "${subAfterSpoof?.feedback}"`
    );

    // Non-owning Instructor 2 blocked from reading or writing feedback
    const crossInstGetFb = await req(`/feedback/submission/${subNoDueId}`, { method: 'GET' }, inst2Token);
    const crossInstPutFb = await req(`/feedback/submission/${subNoDueId}`, {
      method: 'PUT',
      body: JSON.stringify({ writtenFeedback: 'Unauthorized instructor feedback' })
    }, inst2Token);
    record('Feedback Ownership', 'Non-owning Instructor blocked from reading or writing feedback (403)',
      crossInstGetFb.status === 403 && crossInstPutFb.status === 403,
      `getStatus: ${crossInstGetFb.status}, putStatus: ${crossInstPutFb.status}`
    );

    // Validation checks: required writtenFeedback and optional marks bounds
    const blankFb = await req(`/feedback/submission/${subNoDueId}`, {
      method: 'PUT',
      body: JSON.stringify({ writtenFeedback: '   ', improvementSuggestions: 'Add citations' })
    }, inst1Token);
    const overMaxMarksFb = await req(`/feedback/submission/${subNoDueId}`, {
      method: 'PUT',
      body: JSON.stringify({ writtenFeedback: 'Good work', marks: 150 })
    }, inst1Token);
    record('Feedback Validation', 'Rejects blank writtenFeedback and out-of-range marks (400)',
      blankFb.status === 400 && overMaxMarksFb.status === 400,
      `blankStatus: ${blankFb.status}, marksStatus: ${overMaxMarksFb.status}`
    );

    // Owning instructor saves feedback WITHOUT marks or grade (optional marks/grade)
    const createFbNoMarks = await req(`/feedback/submission/${subNoDueId}`, {
      method: 'PUT',
      body: JSON.stringify({
        writtenFeedback: 'Clear problem framing and solid explanation of core concepts.',
        improvementSuggestions: 'Include benchmark comparisons and cite primary sources.',
        marks: null,
        grade: ''
      })
    }, inst1Token);
    const savedFbDoc1 = await Feedback.findOne({ submission: subNoDueId }).lean();
    record('Feedback Persistence', 'Instructor saves written feedback and suggestions without marks/grade (201)',
      createFbNoMarks.status === 201 &&
      createFbNoMarks.body.feedback?.writtenFeedback === 'Clear problem framing and solid explanation of core concepts.' &&
      createFbNoMarks.body.feedback?.improvementSuggestions === 'Include benchmark comparisons and cite primary sources.' &&
      createFbNoMarks.body.feedback?.marks === null &&
      createFbNoMarks.body.feedback?.status === 'Feedback Provided' &&
      !!savedFbDoc1 &&
      savedFbDoc1.marks === null,
      `status: ${createFbNoMarks.status}, persistedId: ${savedFbDoc1?._id}`
    );

    // Owning instructor edits previously submitted feedback and adds optional marks & grade
    const editFb = await req(`/feedback/submission/${subNoDueId}`, {
      method: 'PUT',
      body: JSON.stringify({
        writtenFeedback: 'Updated review: strong reasoning and clean structure throughout.',
        improvementSuggestions: 'Expand section 3 with edge-case complexity notes.',
        marks: 92,
        grade: 'A',
        status: 'Approved'
      })
    }, inst1Token);
    const fbCountForSub = await Feedback.countDocuments({ submission: subNoDueId });
    const updatedFbDoc = await Feedback.findOne({ submission: subNoDueId }).lean();
    record('Feedback Edit', 'Instructor edits existing feedback in place with optional marks and grade (200)',
      editFb.status === 200 &&
      fbCountForSub === 1 &&
      updatedFbDoc?.writtenFeedback === 'Updated review: strong reasoning and clean structure throughout.' &&
      updatedFbDoc?.improvementSuggestions === 'Expand section 3 with edge-case complexity notes.' &&
      updatedFbDoc?.marks === 92 &&
      updatedFbDoc?.grade === 'A' &&
      !!updatedFbDoc?.editedAt &&
      editFb.body.submission?.status === 'Approved' &&
      editFb.body.submission?.feedbackStatus === 'Feedback Provided',
      `status: ${editFb.status}, count: ${fbCountForSub}, marks: ${updatedFbDoc?.marks}, grade: ${updatedFbDoc?.grade}`
    );

    // Student privacy: Student B blocked from Student A feedback; Student A sees own feedback
    const stuBReadStuAFb = await req(`/feedback/submission/${subNoDueId}`, { method: 'GET' }, stuBToken);
    const stuBMyFb = await req('/feedback/my', { method: 'GET' }, stuBToken);
    const stuAMyFb = await req('/feedback/my', { method: 'GET' }, stuAToken);
    const stuAMySubs = await req('/submissions/my', { method: 'GET' }, stuAToken);
    const stuASubDetail = await req(`/submissions/${subNoDueId}`, { method: 'GET' }, stuAToken);

    const stuASubInMyList = (stuAMySubs.body.submissions || []).find(s => String(s._id) === String(subNoDueId));

    record('Feedback Privacy & Student View', 'Student A sees own updated feedback while Student B cannot view it',
      stuBReadStuAFb.status === 403 &&
      stuBMyFb.status === 200 &&
      !(stuBMyFb.body.feedbacks || []).some(f => String(f.submission?._id || f.submission) === String(subNoDueId)) &&
      stuAMyFb.status === 200 &&
      (stuAMyFb.body.feedbacks || []).some(
        f => String(f.submission?._id || f.submission) === String(subNoDueId) &&
          f.writtenFeedback === 'Updated review: strong reasoning and clean structure throughout.' &&
          f.grade === 'A'
      ) &&
      stuASubInMyList?.feedbackStatus === 'Feedback Provided' &&
      stuASubInMyList?.feedbackDetails?.improvementSuggestions === 'Expand section 3 with edge-case complexity notes.' &&
      stuASubDetail.status === 200 &&
      stuASubDetail.body.feedbackDetails?.marks === 92 &&
      stuASubDetail.body.submission?.feedbackStatus === 'Feedback Provided',
      `stuBGetStatus: ${stuBReadStuAFb.status}, stuAMyCount: ${stuAMyFb.body.feedbacks?.length}`
    );

    // -----------------------------------------------------------------
    // 19. LOCAL INSTRUCTOR SETUP SCRIPT SAFETY GUARDS
    // -----------------------------------------------------------------
    const throwsWith = (fn) => {
      try {
        fn();
        return false;
      } catch (err) {
        return true;
      }
    };

    const blocksProdEnv = throwsWith(() =>
      assertLocalDevelopmentSeedSafe({
        NODE_ENV: 'production',
        MONGODB_URI: 'mongodb://127.0.0.1:27017/plagiguard'
      })
    );
    const blocksAtlasUri = throwsWith(() =>
      assertLocalDevelopmentSeedSafe({
        NODE_ENV: 'development',
        MONGODB_URI: 'mongodb+srv://user:pass@cluster0.mongodb.net/plagiguard'
      })
    );
    const blocksRemoteHost = throwsWith(() =>
      assertLocalDevelopmentSeedSafe({
        NODE_ENV: 'development',
        MONGODB_URI: 'mongodb://db.remote.example:27017/plagiguard'
      })
    );
    const blocksProdDbName = throwsWith(() =>
      assertLocalDevelopmentSeedSafe({
        NODE_ENV: 'development',
        MONGODB_URI: 'mongodb://127.0.0.1:27017/plagiguard_prod'
      })
    );
    const allowsLocalUri =
      assertLocalDevelopmentSeedSafe({
        NODE_ENV: 'development',
        MONGODB_URI: 'mongodb://127.0.0.1:27017/plagiguard'
      }).dbName === 'plagiguard';

    record('Instructor Seed Guards', 'Blocks production/remote/Atlas environments and allows local mongodb:// URI',
      blocksProdEnv && blocksAtlasUri && blocksRemoteHost && blocksProdDbName && allowsLocalUri,
      `prod: ${blocksProdEnv}, atlas: ${blocksAtlasUri}, remote: ${blocksRemoteHost}, prodDb: ${blocksProdDbName}, local: ${allowsLocalUri}`
    );

    const blocksMissingEmail = throwsWith(() =>
      getInstructorSeedConfig({ INSTRUCTOR_PASSWORD: 'ValidPassword123!' })
    );
    const blocksShortPass = throwsWith(() =>
      getInstructorSeedConfig({
        INSTRUCTOR_EMAIL: 'inst@plagiguard.local',
        INSTRUCTOR_PASSWORD: 'short'
      })
    );
    const validSeedCfg = getInstructorSeedConfig({
      INSTRUCTOR_NAME: '  Ada Lovelace  ',
      INSTRUCTOR_EMAIL: '  Ada@PlagiGuard.local ',
      INSTRUCTOR_PASSWORD: 'ValidPassword123!'
    });

    let remoteWriteBlocked = false;
    if (mongoose.connection.host && mongoose.connection.host.endsWith('.mongodb.net')) {
      try {
        await seedLocalInstructor({
          NODE_ENV: 'development',
          MONGODB_URI: 'mongodb://127.0.0.1:27017/plagiguard',
          INSTRUCTOR_EMAIL: 'inst@plagiguard.local',
          INSTRUCTOR_PASSWORD: 'ValidPassword123!'
        });
      } catch (err) {
        remoteWriteBlocked = /non-local MongoDB host/i.test(err.message);
      }
    } else {
      remoteWriteBlocked = true;
    }

    record('Instructor Seed Config', 'Validates env credentials without hardcoding and refuses non-local DB writes',
      blocksMissingEmail &&
      blocksShortPass &&
      validSeedCfg.name === 'Ada Lovelace' &&
      validSeedCfg.email === 'ada@plagiguard.local' &&
      remoteWriteBlocked,
      `missingEmail: ${blocksMissingEmail}, shortPass: ${blocksShortPass}, remoteBlocked: ${remoteWriteBlocked}`
    );

    // -----------------------------------------------------------------
    // SUMMARY
    // -----------------------------------------------------------------
    const total = results.length;
    const passed = results.filter(r => r.pass).length;
    const failed = results.filter(r => !r.pass).length;

    console.log('\n==================================================');
    console.log(`TEST SUMMARY: ${total} Tests | ${passed} Passed | ${failed} Failed`);
    console.log('==================================================\n');

    if (failed > 0) {
      process.exitCode = 1;
    }
  } catch (err) {
    console.error('Fatal error during test execution:', err);
    process.exitCode = 1;
  } finally {
    // Clean up ONLY the tracked test documents created during this run
    const expectedCleanupDb = process.env.TEST_DB_NAME || 'PlagiGuard_test';
    if (
      canCleanupDb &&
      mongoose.connection.readyState === 1 &&
      mongoose.connection.name &&
      mongoose.connection.name.toLowerCase() !== 'plagiguard' &&
      mongoose.connection.name === expectedCleanupDb
    ) {
      try {
        if (createdSubmissionIds.length > 0) {
          await Feedback.deleteMany({ submission: { $in: createdSubmissionIds } });
          await Submission.deleteMany({ _id: { $in: createdSubmissionIds } });
        }
        if (createdAssignmentIds.length > 0) {
          await SimilarityReportPair.deleteMany({ assignment: { $in: createdAssignmentIds } });
          await SimilarityReport.deleteMany({ assignment: { $in: createdAssignmentIds } });
          await Assignment.deleteMany({ _id: { $in: createdAssignmentIds } });
        }
        if (createdUserIds.length > 0) {
          await User.deleteMany({ _id: { $in: createdUserIds } });
        }
        if (initialSettingsSnapshot) {
          await Settings.findOneAndUpdate(
            { key: 'global' },
            {
              $set: {
                ngramSize: initialSettingsSnapshot.ngramSize,
                similarityThreshold: initialSettingsSnapshot.similarityThreshold,
                minimumMatchingNGrams: initialSettingsSnapshot.minimumMatchingNGrams,
                minimumWords: initialSettingsSnapshot.minimumWords
              }
            }
          );
        } else {
          await Settings.deleteOne({ key: 'global' });
        }
        console.log('Test cleanup completed: All temporary test records removed.');
      } catch (cleanupError) {
        console.error('Error during test cleanup:', cleanupError);
      }
    }

    try {
      await mongoose.disconnect();
    } catch (e) {
      // ignore
    }
  }
}

runAllTests();
