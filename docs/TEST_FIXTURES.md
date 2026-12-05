# PlagiGuard – Person 3 Safe Test Fixtures (P3.1)

> All fixtures below use synthetic `.invalid` / `.local` placeholder identities and meet the default `minimumWords: 20` requirement (with `ngramSize: 3`, `similarityThreshold: 30`, `minimumMatchingNGrams: 3`). Do **not** store real credentials or production MongoDB/JWT secrets in git.

---

## 1. Authentication Fixtures

### 1.1 Instructor Login (Pre-seeded Non-Public Account)
- **Endpoint:** `POST /api/auth/login`
- **Setup Prerequisite:** Provisioned via `createInstructor.js` (or test seed) using environment variable `TEST_INSTRUCTOR_PASSWORD` (never hardcoded in Postman or docs).
- **Request Body:**
  ```json
  {
    "email": "{{instructorEmail}}",
    "password": "{{instructorPassword}}"
  }
  ```
  *Placeholder value for environment:* `instructorEmail = "testinstructor@plagiguard.local"`
- **Expected Result:** `200 OK`, `success: true`, `data.role: "instructor"`, non-empty `token`.

### 1.2 Student Registration & Login (Two Isolated Test Students)
- **Student 1 Register (`POST /api/auth/register`):**
  ```json
  {
    "name": "QA Student One",
    "email": "qa.student1.fixture@test.invalid",
    "password": "{{studentPassword}}"
  }
  ```
  - **Expected:** `201 Created`, `data.role: "student"`. (Subsequent runs may receive `409` if already registered; use a timestamped alias or clean up after regression.)
- **Student 1 Login (`POST /api/auth/login`):**
  ```json
  {
    "email": "qa.student1.fixture@test.invalid",
    "password": "{{studentPassword}}"
  }
  ```
  - **Expected:** `200 OK`, `data.role: "student"`, non-empty `token`.
- **Student 2 Register & Login:**
  - `name`: `"QA Student Two"`
  - `email`: `"qa.student2.fixture@test.invalid"`
  - `password`: `"{{studentPassword}}"`

---

## 2. Assignment Creation Fixture

- **Endpoint:** `POST /api/assignments` (Bearer `{{instructorToken}}`)
- **Request Body:**
  ```json
  {
    "title": "QA Regression Essay: Distributed Consensus",
    "course": "CS-401 Distributed Systems",
    "description": "Explain Raft and Paxos fault tolerance in at least 20 words.",
    "dueDate": "2026-12-31",
    "maxMarks": 100,
    "minWords": 20
  }
  ```
- **Expected Result:** `201 Created`, `data._id` returned, `data.maxMarks === 100`, `data.minWords === 20`.

---

## 3. Submission & Similarity Test Matrix Fixtures

> Default settings assumed: `ngramSize = 3`, `similarityThreshold = 30`, `minimumMatchingNGrams = 3`, `minimumWords = 20`.

### 3.1 Baseline Student 1 Submission
- **Endpoint:** `POST /api/submissions` (Bearer `{{student1Token}}`)
- **Request Body (25 words, 23 unique 3-grams):**
  ```json
  {
    "assignment": "{{assignmentId}}",
    "filename": "qa_student1_baseline.txt",
    "text": "Distributed systems rely on consensus algorithms like Raft and Paxos to replicate state machines reliably across independent server nodes during partial network failures and restarts."
  }
  ```
- **Expected Result:** `201 Created`, `submission.wordCount === 25`, `submission.status === "submitted"` (before identical match is submitted).

### 3.2 Identical Submission (Student 2 $\to$ Expected 100% Similarity, Flagged)
- **Endpoint:** `POST /api/submissions` (Bearer `{{student2Token}}`)
- **Request Body (exact same 25 words, different casing/punctuation to test normalization):**
  ```json
  {
    "assignment": "{{assignmentId}}",
    "filename": "qa_student2_identical.txt",
    "text": "DISTRIBUTED SYSTEMS rely on consensus algorithms, like Raft and Paxos, to replicate state machines reliably across independent server nodes during partial network failures and restarts!"
  }
  ```
- **Expected Result:**
  - `201 Created`
  - `analysis.maxSimilarity === 100`
  - `analysis.flagged === true`
  - `analysis.matchingNGrams.length === 23`
  - Student 1's submission is bidirectionally updated to `maxSimilarity: 100`, `flagged: true`, `status: "flagged"`.

### 3.3 Partially Overlapping Submission (Student 2 or Student 3 $\to$ Expected 35.29% Similarity, Flagged)
- **Text (25 words: shares first 14 words = 12 shared 3-grams, diverges on last 11 words):**
  ```json
  {
    "assignment": "{{assignmentId}}",
    "filename": "qa_partial_overlap.txt",
    "text": "Distributed systems rely on consensus algorithms like Raft and Paxos to replicate state machines using quorum voting timers snapshotting log compaction and deterministic replay buffers."
  }
  ```
- **Deterministic Math Check (against Baseline 3.1):**
  - Baseline 3.1 has 23 unique 3-grams; Partial 3.3 has 23 unique 3-grams.
  - Shared 3-grams (`distributed systems rely` ... `to replicate state`, `replicate state machines`): **12**
  - Union size: $23 + 23 - 12 = 34$
  - Expected Jaccard Score: $\frac{12}{34} \times 100 = 35.29\%$
  - Since `35.29 >= 30` and `12 >= 3`: `flagged === true`.

### 3.4 Unrelated Submission (Expected 0% Similarity, Not Flagged)
- **Text (24 words, completely disjoint vocabulary):**
  ```json
  {
    "assignment": "{{assignmentId}}",
    "filename": "qa_unrelated.txt",
    "text": "Botanical gardens cultivate rare orchids ferns and alpine conifers inside climate controlled glasshouses to support conservation research pollination biology and public ecological education programs."
  }
  ```
- **Expected Result:**
  - Pairwise similarity vs Baseline 3.1: `0%`
  - `matchingNGrams`: `[]`
  - `flagged`: `false`

---

## 4. Instructor Similarity Report Fixture

- **Endpoint:** `GET /api/assignments/{{assignmentId}}/similarity-report?allPage=1&allLimit=50` (Bearer `{{instructorToken}}`)
- **Expected Result:** `200 OK`
  - `assignment._id === "{{assignmentId}}"`
  - `report.totalSubmissions >= 2`
  - `report.totalPairs >= 1`
  - `report.flaggedPairsCount >= 1`
  - `report.highestSimilarity === 100`
  - `report.flaggedPairs[0].student1.name` and `student2.name` populated
  - `report.pagination` present (`allPairs`, `flaggedPairs`)

---

## 5. Unauthorized Access Fixtures (Negative Security Matrix)

| Scenario | Method & Path | Token | Expected Status | Expected Message Pattern |
| :--- | :--- | :--- | :---: | :--- |
| Unauthenticated assignments fetch | `GET /api/assignments` | None | `401` | `"Authentication required..."` |
| Student attempts to create assignment | `POST /api/assignments` | `{{studentToken}}` | `403` | `"You do not have permission..."` |
| Student views instructor similarity report | `GET /api/assignments/{{assignmentId}}/similarity-report` | `{{studentToken}}` | `403` | `"You do not have permission..."` |
| Student updates global settings | `PUT /api/settings` | `{{studentToken}}` | `403` | `"You do not have permission..."` |
| Instructor attempts student submission | `POST /api/submissions` | `{{instructorToken}}` | `403` | `"You do not have permission..."` |
| Student views another student's submission | `GET /api/submissions/{{otherStudentSubmissionId}}` | `{{studentToken}}` | `403` | `"You can only view your own submission"` |
| Student attempts role escalation on profile | `PATCH /api/auth/profile` (`{"role":"instructor"}`) | `{{studentToken}}` | `400` | `"Email, password, and role cannot be changed..."` |

---

## 6. Invalid Input Fixtures

| Scenario | Method & Path | Payload | Expected Status |
| :--- | :--- | :--- | :---: |
| Short password on register | `POST /api/auth/register` | `{"name":"Test","email":"a@test.invalid","password":"123"}` | `400` |
| Malformed email on register | `POST /api/auth/register` | `{"name":"Test","email":"not-an-email","password":"ValidPassword123!"}` | `400` |
| Assignment missing `course` | `POST /api/assignments` | `{"title":"No Course"}` | `400` |
| Invalid assignment ID format | `GET /api/assignments/not-an-id` | — | `400` |
| Submission below minimum words | `POST /api/submissions` | `{"assignment":"{{assignmentId}}","text":"Too short."}` | `400` |
| Grade exceeding `maxMarks` | `PATCH /api/submissions/{{submissionId}}/grade` | `{"marks":9999}` | `400` |
| Negative marks | `PATCH /api/submissions/{{submissionId}}/grade` | `{"marks":-5}` | `400` |
| Settings threshold `> 100` | `PUT /api/settings` | `{"similarityThreshold":150}` | `400` |
| Malformed JSON syntax | `POST /api/auth/login` | `{ broken json ` | `400` |
