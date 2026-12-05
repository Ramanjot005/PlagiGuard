# PlagiGuard Backend API Contract

> **Source of Truth:** Derived directly from `backend/server.js`, `backend/routes/*.js`, `backend/middleware/authMiddleware.js`, `backend/controllers/*.js`, `backend/models/*.js`, and `backend/services/upload/*` on branch `main` (`bece83d`).
>
> **Base URL:**
> - Local development: `http://localhost:5000/api`
> - Deployed Render backend: `https://plagiguard-backend-1.onrender.com/api`

---

## Global Conventions

### Authentication Header
All protected endpoints require:
```http
Authorization: Bearer <jwt_token>
```

### Global Auth & Middleware Errors
| Status | Condition | Body |
| :---: | :--- | :--- |
| `401` | Missing `Authorization` header or not starting with `Bearer ` | `{"success":false,"message":"Authentication required. Please provide a token."}` |
| `401` | Empty token after `Bearer ` | `{"success":false,"message":"Invalid authorization format"}` |
| `401` | Expired JWT | `{"success":false,"message":"Token has expired. Please log in again."}` |
| `401` | Malformed / invalid JWT signature | `{"success":false,"message":"Invalid authentication token"}` |
| `401` | User ID in JWT no longer exists in MongoDB | `{"success":false,"message":"User account not found"}` |
| `403` | Authenticated role not in `allowedRoles` | `{"success":false,"message":"You do not have permission to access this resource"}` |
| `400` | Malformed JSON body | `{"success":false,"message":"Invalid JSON payload received"}` |
| `404` | Unknown API route | `{"success":false,"message":"API route not found"}` |
| `500` | Missing `JWT_SECRET` | `{"success":false,"message":"Server authentication configuration error"}` |
| `500` | Unhandled server error | `{"success":false,"message":"An unexpected server error occurred"}` |

---

## 1. Health & Diagnostic Routes (`backend/server.js`)

### 1.1 `GET /api/health`
- **Auth required:** No
- **Required role:** Public
- **Query parameters:** None
- **Request body:** None
- **Success (`200`):**
  ```json
  {
    "success": true,
    "message": "PlagiGuard backend is running"
  }
  ```
- **Errors:** Standard `500` if unhandled error occurs.

### 1.2 `GET /api/protected`
- **Auth required:** Yes (`protect`)
- **Required role:** Any (`student`, `instructor`)
- **Success (`200`):**
  ```json
  {
    "success": true,
    "message": "You accessed a protected route successfully",
    "user": {
      "id": "<userId>",
      "name": "<name>",
      "email": "<email>",
      "role": "student | instructor"
    }
  }
  ```
- **Errors:** `401`

### 1.3 `GET /api/student/dashboard`
- **Auth required:** Yes (`protect`)
- **Required role:** `student`
- **Success (`200`):**
  ```json
  {
    "success": true,
    "message": "Student dashboard accessed successfully",
    "user": { "id": "<userId>", "name": "<name>", "email": "<email>", "role": "student" }
  }
  ```
- **Errors:** `401`, `403`

### 1.4 `GET /api/instructor/dashboard`
- **Auth required:** Yes (`protect`)
- **Required role:** `instructor`
- **Success (`200`):**
  ```json
  {
    "success": true,
    "message": "Instructor dashboard accessed successfully",
    "user": { "id": "<userId>", "name": "<name>", "email": "<email>", "role": "instructor" }
  }
  ```
- **Errors:** `401`, `403`

---

## 2. Authentication & Profile (`/api/auth`)

### 2.1 `POST /api/auth/register`
Public registration always assigns `role: "student"`.
- **Auth required:** No
- **Required role:** Public
- **Request body (`application/json`):**
  ```json
  {
    "name": "string (non-empty after trim)",
    "email": "string (valid email)",
    "password": "string (min length 8)"
  }
  ```
- **Success (`201`):**
  ```json
  {
    "success": true,
    "message": "User registered successfully",
    "data": {
      "id": "<ObjectId>",
      "name": "<name>",
      "email": "<normalizedEmail>",
      "role": "student",
      "createdAt": "<ISO8601>"
    }
  }
  ```
- **Errors:**
  - `400`: `"Name, email, and password are required"` | `"Name, email, and password must be text"` | `"Name cannot be empty"` | `"Please enter a valid email address"` | `"Password must be at least 8 characters long"`
  - `409`: `"An account with this email already exists"`
  - `500`: `"Unable to register user"`

### 2.2 `POST /api/auth/login`
- **Auth required:** No
- **Required role:** Public
- **Request body (`application/json`):**
  ```json
  {
    "email": "string",
    "password": "string"
  }
  ```
- **Success (`200`):** (JWT expires in `1d`, payload `{ userId, role }`)
  ```json
  {
    "success": true,
    "message": "Login successful",
    "data": {
      "id": "<ObjectId>",
      "name": "<name>",
      "email": "<email>",
      "role": "student | instructor"
    },
    "token": "<jwt>"
  }
  ```
- **Errors:**
  - `400`: `"Email and password are required"` | `"Email and password must be text"`
  - `401`: `"Invalid email or password"`
  - `500`: `"Server authentication configuration error"` | `"Unable to log in"`

### 2.3 `GET /api/auth/profile`
- **Auth required:** Yes (`protect`)
- **Required role:** Any (`student`, `instructor`)
- **Success (`200`):**
  ```json
  {
    "success": true,
    "data": {
      "id": "<ObjectId>",
      "name": "<name>",
      "email": "<email>",
      "role": "student | instructor",
      "profileImageUrl": "<string>",
      "createdAt": "<ISO8601>"
    }
  }
  ```
- **Errors:** `401`, `404` (`"User not found"`), `500` (`"Unable to retrieve profile"`)

### 2.4 `PATCH /api/auth/profile`
- **Auth required:** Yes (`protect`)
- **Required role:** Any (`student`, `instructor`)
- **Request body (`application/json`):** At least one allowed field (`name`, `profileImageUrl`). Sending `role`, `email`, `password`, or `passwordHash` is rejected.
  ```json
  {
    "name": "string (optional, non-empty)",
    "profileImageUrl": "string (optional)"
  }
  ```
- **Success (`200`):**
  ```json
  {
    "success": true,
    "message": "Profile updated successfully",
    "data": {
      "id": "<ObjectId>",
      "name": "<name>",
      "email": "<email>",
      "role": "student | instructor",
      "profileImageUrl": "<string>",
      "updatedAt": "<ISO8601>"
    }
  }
  ```
- **Errors:**
  - `400`: `"Email, password, and role cannot be changed via profile update"` | `"Name must be a non-empty string"` | `"Profile image URL must be text"` | `"Provide at least one allowed field to update"`
  - `401`, `404` (`"User not found"`), `500` (`"Unable to update profile"`)

---

## 3. Assignments (`/api/assignments`)

### 3.1 `GET /api/assignments`
Students receive all assignments; instructors receive only assignments where `createdBy === req.user.id`. Sorted by `createdAt: -1`.
- **Auth required:** Yes (`protect`)
- **Required role:** Any (`student`, `instructor`)
- **Query parameters:** None
- **Success (`200`):**
  ```json
  {
    "success": true,
    "count": 1,
    "data": [
      {
        "_id": "<ObjectId>",
        "title": "string",
        "course": "string",
        "description": "string",
        "createdBy": "<ObjectId>",
        "dueDate": "<ISO8601 | null>",
        "maxMarks": 100,
        "minWords": null,
        "createdAt": "<ISO8601>",
        "updatedAt": "<ISO8601>"
      }
    ]
  }
  ```
- **Errors:** `401`, `500` (`"Unable to fetch assignments"`)

### 3.2 `POST /api/assignments`
- **Auth required:** Yes (`protect`)
- **Required role:** `instructor`
- **Request body (`application/json`):**
  ```json
  {
    "title": "string (required, non-empty)",
    "course": "string (required, non-empty)",
    "description": "string (optional, default '')",
    "dueDate": "ISO date string | '' | null (optional)",
    "maxMarks": "number >= 1 (optional, default 100)",
    "minWords": "integer 5..5000 | null (optional)"
  }
  ```
  *Note:* Values of `minWords < 5` or non-integer fall back to `null`; `minWords > 5000` triggers Mongoose schema validation (`500`).
- **Success (`201`):**
  ```json
  {
    "success": true,
    "message": "Assignment created successfully",
    "data": {
      "_id": "<ObjectId>",
      "title": "...",
      "course": "...",
      "description": "...",
      "createdBy": "<instructorId>",
      "dueDate": "<ISO8601 | null>",
      "maxMarks": 100,
      "minWords": null,
      "createdAt": "<ISO8601>",
      "updatedAt": "<ISO8601>"
    }
  }
  ```
- **Errors:** `400` (missing/invalid `title`, `course`, `description`, `dueDate`, `maxMarks`), `401`, `403`, `500` (`"Unable to create assignment"`)

### 3.3 `GET /api/assignments/:id`
- **Auth required:** Yes (`protect`)
- **Required role:** Any (`student`, `instructor`)
- **Success (`200`):**
  ```json
  {
    "success": true,
    "assignment": {
      "_id": "<ObjectId>",
      "title": "...",
      "course": "...",
      "description": "...",
      "createdBy": { "_id": "<ObjectId>", "name": "...", "email": "..." },
      "dueDate": "<ISO8601 | null>",
      "maxMarks": 100,
      "minWords": null,
      "createdAt": "<ISO8601>",
      "updatedAt": "<ISO8601>"
    }
  }
  ```
- **Errors:** `400` (`"Invalid assignment ID"`), `401`, `404` (`"Assignment not found"`), `500` (`"Unable to fetch assignment"`)

### 3.4 `PUT /api/assignments/:id`
Only the owning instructor (`createdBy === req.user.id`) can update.
- **Auth required:** Yes (`protect`)
- **Required role:** `instructor` (owner)
- **Request body (`application/json`):** At least one of `title`, `course`, `description`, `dueDate`, `maxMarks`. (*Note:* `minWords` is not currently in `allowedFields`.)
- **Success (`200`):**
  ```json
  {
    "success": true,
    "message": "Assignment updated successfully",
    "data": { "...updatedAssignment" }
  }
  ```
- **Errors:**
  - `400`: Invalid ID, no allowed fields, or field validation failure
  - `401`, `403`: `"You can only update your own assignments"` (or non-instructor role)
  - `404`: `"Assignment not found"`
  - `500`: `"Unable to update assignment"`

### 3.5 `DELETE /api/assignments/:id`
Only the owning instructor can delete, and only when the assignment has `0` submissions. Also deletes associated `SimilarityReport` and `SimilarityReportPair` records.
- **Auth required:** Yes (`protect`)
- **Required role:** `instructor` (owner)
- **Success (`200`):**
  ```json
  {
    "success": true,
    "message": "Assignment deleted successfully"
  }
  ```
- **Errors:**
  - `400`: `"Invalid assignment ID"` | `"Cannot delete assignment with N existing student submission(s)"`
  - `401`, `403`: `"You can only delete your own assignments"`
  - `404`: `"Assignment not found"`
  - `500`: `"Unable to delete assignment"`

### 3.6 `GET /api/assignments/:id/similarity-report`
Retrieves (and auto-regenerates if missing, `refresh=true`, or stale) the assignment-level `SimilarityReport`. Supports pagination via `SimilarityReportPair` when `pairsTruncated` (`totalPairs > 200` or `flaggedPairsCount > 100`) or explicit page query params are supplied.
- **Auth required:** Yes (`protect`)
- **Required role:** `instructor` (owner)
- **Query parameters:**
  - `refresh` (`"true"` to force regeneration)
  - `allPage` or `page` (int $\ge 1$, default `1`)
  - `allLimit` or `limit` (int `1..200`, default `200`)
  - `flaggedPage` (int $\ge 1$, default `1`)
  - `flaggedLimit` (int `1..200`, default `200`)
- **Success (`200`):**
  ```json
  {
    "success": true,
    "assignment": {
      "_id": "<ObjectId>",
      "title": "...",
      "course": "...",
      "maxMarks": 100,
      "dueDate": "<ISO8601 | null>",
      "minWords": null
    },
    "report": {
      "_id": "<ObjectId>",
      "assignment": "<ObjectId>",
      "generatedBy": "<ObjectId | null>",
      "ngramSize": 3,
      "similarityThreshold": 30,
      "minimumMatchingNGrams": 3,
      "settingsUpdatedAt": "<ISO8601 | null>",
      "latestSubmissionUpdatedAt": "<ISO8601 | null>",
      "totalSubmissions": 2,
      "totalPairs": 1,
      "flaggedPairsCount": 1,
      "highestSimilarity": 100,
      "averageSimilarity": 100,
      "pairsTruncated": false,
      "flaggedPairs": [
        {
          "submission1": { "_id": "...", "filename": "...", "wordCount": 25, "submittedAt": "...", "status": "flagged" },
          "submission2": { "_id": "...", "filename": "...", "wordCount": 25, "submittedAt": "...", "status": "flagged" },
          "student1": { "_id": "...", "name": "...", "email": "..." },
          "student2": { "_id": "...", "name": "...", "email": "..." },
          "similarity": 100,
          "matchingNGramCount": 23,
          "matchingNGrams": ["..."],
          "flagged": true
        }
      ],
      "allPairs": [ "..." ],
      "generatedAt": "<ISO8601>",
      "pagination": {
        "totalPairs": 1,
        "totalFlaggedPairs": 1,
        "allPairs": { "page": 1, "limit": 1, "total": 1, "totalPages": 1, "hasMore": false },
        "flaggedPairs": { "page": 1, "limit": 1, "total": 1, "totalPages": 1, "hasMore": false }
      }
    }
  }
  ```
- **Errors:**
  - `400`: `"Invalid assignment ID"`
  - `401`, `403`: `"You can only view similarity reports for your own assignments"`
  - `404`: `"Assignment not found"`
  - `500`: `"Unable to generate assignment similarity report"`

---

## 4. Submissions & Grading (`/api/submissions`)

### 4.1 `POST /api/submissions`
Accepts either `application/json` OR `multipart/form-data` (single `file` field: `.pdf`, `.docx`, `.txt`, max 10 MB; extracted text populates `text` and `req.file.originalname` populates `filename`). Triggers `reanalyzeAllSubmissions()` and `generateAssignmentSimilarityReport()`.
- **Auth required:** Yes (`protect`)
- **Required role:** `student`
- **Request body:**
  - JSON: `{ "assignment": "<ObjectId>", "filename": "string (optional, default 'submission.txt')", "text": "string (required, >= minWords)" }`
  - Multipart: `assignment` (text), `file` (`.pdf` | `.docx` | `.txt`)
- **Success (`201`):**
  ```json
  {
    "success": true,
    "message": "Submission saved and analyzed successfully",
    "submission": {
      "_id": "<ObjectId>",
      "student": { "_id": "...", "name": "...", "email": "..." },
      "assignment": { "_id": "...", "title": "...", "course": "...", "dueDate": "...", "maxMarks": 100 },
      "filename": "...",
      "wordCount": 30,
      "submittedAt": "<ISO8601>",
      "marks": null,
      "feedback": "",
      "markedAt": null,
      "maxSimilarity": 0,
      "flagged": false,
      "topMatch": { "submission": null, "student": null, "similarity": 0 },
      "matchingNGrams": [],
      "status": "submitted",
      "analysis": { "ngramSize": 3, "analyzedAt": "<ISO8601>" }
    },
    "analysis": {
      "submissionId": "<ObjectId>",
      "maxSimilarity": 0,
      "flagged": false,
      "topMatch": { "submission": null, "student": null, "similarity": 0 },
      "matchingNGrams": []
    },
    "warning": null
  }
  ```
  *(Note: `text` is excluded from `submission` via `.select("-text")`.)*
- **Errors:**
  - `400`: `"Please provide a valid assignment ID"` | `"Submission text is required"` | `"Your submission has N words. Minimum required words: M."` | `"No readable text found in the uploaded file."`
  - `413`: `"File size cannot exceed 10 MB."` (Multer `LIMIT_FILE_SIZE`)
  - `401`, `403`, `404` (`"Assignment not found"`)
  - `500`: `"Unable to create submission"` *(Current known issue: invalid file errors from `uploadMiddleware.js` / `fileValidator.js` also fall through to `500`)*

### 4.2 `GET /api/submissions/my`
- **Auth required:** Yes (`protect`)
- **Required role:** `student`
- **Success (`200`):**
  ```json
  {
    "success": true,
    "count": 1,
    "submissions": [
      {
        "_id": "<ObjectId>",
        "student": "<ObjectId>",
        "assignment": { "_id": "...", "title": "...", "course": "...", "dueDate": "...", "maxMarks": 100 },
        "filename": "...",
        "wordCount": 30,
        "submittedAt": "<ISO8601>",
        "marks": null,
        "feedback": "",
        "maxSimilarity": 0,
        "flagged": false,
        "topMatch": { "submission": "<ObjectId | null>", "student": "<ObjectId | null>", "similarity": 0 },
        "matchingNGrams": [],
        "status": "submitted"
      }
    ]
  }
  ```
  *(Excludes `text`.)*
- **Errors:** `401`, `403`, `500` (`"Unable to fetch submissions"`)

### 4.3 `GET /api/submissions/reports`
Scoped to assignments where `createdBy === req.user.id`.
- **Auth required:** Yes (`protect`)
- **Required role:** `instructor`
- **Success (`200`):**
  ```json
  {
    "success": true,
    "count": 2,
    "submissions": [ "...submission docs without text, populating student(name,email) & assignment(title,course,maxMarks)" ],
    "comparisons": [
      {
        "submission1": "<ObjectId>",
        "submission2": "<ObjectId>",
        "student1": "<ObjectId>",
        "student2": "<ObjectId>",
        "assignment1": "<ObjectId>",
        "assignment2": "<ObjectId>",
        "similarity": 100,
        "matchingNGrams": ["..."],
        "flagged": true
      }
    ]
  }
  ```
- **Errors:** `401`, `403`, `500` (`"Unable to fetch submission reports"`)

### 4.4 `GET /api/submissions/reports/pairwise`
Scoped to assignments where `createdBy === req.user.id`.
- **Auth required:** Yes (`protect`)
- **Required role:** `instructor`
- **Success (`200`):**
  ```json
  {
    "success": true,
    "count": 1,
    "comparisons": [
      {
        "submission1": "<ObjectId>",
        "submission2": "<ObjectId>",
        "student1": "<ObjectId>",
        "student2": "<ObjectId>",
        "assignment1": "<ObjectId>",
        "assignment2": "<ObjectId>",
        "similarity": 100,
        "matchingNGrams": ["..."],
        "flagged": true
      }
    ]
  }
  ```
- **Errors:** `401`, `403`, `500` (`"Unable to generate similarity report"`)

### 4.5 `GET /api/submissions/assignment/:assignmentId`
- **Auth required:** Yes (`protect`)
- **Required role:** `instructor` (owner of `assignmentId`)
- **Success (`200`):**
  ```json
  {
    "success": true,
    "count": 2,
    "submissions": [ "...submissions for assignmentId without text, populating student(name,email)" ]
  }
  ```
- **Errors:** `400` (`"Invalid assignment ID"`), `401`, `403` (`"You can only view submissions for your own assignments"`), `404` (`"Assignment not found"`), `500` (`"Unable to fetch assignment submissions"`)

### 4.6 `PATCH /api/submissions/:id/grade`
- **Auth required:** Yes (`protect`)
- **Required role:** `instructor` (owner of `submission.assignment`)
- **Request body (`application/json`):**
  ```json
  {
    "marks": "number (required, 0 <= marks <= assignment.maxMarks)",
    "feedback": "string (optional, default '')",
    "status": "enum: submitted | flagged | graded | Marked | Needs Revision | Approved (optional, default 'graded')"
  }
  ```
- **Success (`200`):**
  ```json
  {
    "success": true,
    "message": "Marks and feedback saved successfully",
    "submission": { "...full saved submission document" }
  }
  ```
- **Errors:**
  - `400`: `"Invalid submission ID"` | `"Marks must be a valid non-negative number"` | `"Marks cannot exceed maximum marks (M)"` | `"Feedback must be text"` | `"Invalid status. Allowed statuses are: ..."`
  - `401`, `403`: `"Only instructors can grade submissions"` | `"You can only grade submissions for your own assignments"`
  - `404`: `"Submission not found"` | `"Associated assignment not found"`
  - `500`: `"Unable to save marks and feedback"`

### 4.7 `PATCH /api/submissions/:id`
Only the submitting student can update, and only if `marks` is `null`/`undefined`. When `text` changes, triggers `reanalyzeAllSubmissions()` and updates the assignment `SimilarityReport`.
- **Auth required:** Yes (`protect`)
- **Required role:** `student` (owner of submission)
- **Request body (`application/json`):** At least one of `text` (non-empty string meeting `minimumWords`) or `filename` (non-empty string).
- **Success (`200`):**
  ```json
  {
    "success": true,
    "message": "Submission updated successfully",
    "submission": { "...submission without text" },
    "analysis": { "...included only when text was updated" }
  }
  ```
- **Errors:**
  - `400`: `"Invalid submission ID"` | `"Cannot update a submission that has already been graded"` | `"Submission text or filename is required"` | `"Submission text must be a non-empty string"` | `"Your submission has N words. Minimum required words: M."` | `"Filename must be a non-empty string"`
  - `401`, `403`: `"Only the student who submitted this work can update it"`
  - `404`: `"Submission not found"`
  - `500`: `"Submission was updated, but similarity analysis failed"` | `"Submission update failed"`

### 4.8 `GET /api/submissions/:id`
Students can view only their own submission; instructors can view submissions for assignments they created. Returns full `text`. When called by an `instructor`, runs `analyzeSubmission(submission._id)` and returns `analysis`.
- **Auth required:** Yes (`protect`)
- **Required role:** `student` (owner) or `instructor` (assignment owner)
- **Success (`200`):**
  ```json
  {
    "success": true,
    "submission": {
      "_id": "<ObjectId>",
      "student": { "_id": "...", "name": "...", "email": "..." },
      "assignment": { "_id": "...", "title": "...", "course": "...", "maxMarks": 100, "createdBy": "..." },
      "filename": "...",
      "text": "...",
      "wordCount": 30,
      "maxSimilarity": 100,
      "flagged": true,
      "topMatch": { "submission": "...", "student": "...", "similarity": 100 },
      "matchingNGrams": ["..."],
      "status": "flagged",
      "marks": null,
      "feedback": ""
    },
    "analysis": "null (for student) | { submissionId, maxSimilarity, flagged, topMatch, matchingNGrams } (for instructor)"
  }
  ```
- **Errors:**
  - `400`: `"Invalid submission ID"`
  - `401`, `403`: `"You can only view your own submission"` | `"You can only view submissions for your own assignments"`
  - `404`: `"Submission not found"`
  - `500`: `"Unable to fetch submission"`

---

## 5. Settings (`/api/settings`)

### 5.1 `GET /api/settings`
Retrieves global settings (creates default document if absent: `ngramSize: 3`, `similarityThreshold: 30`, `minimumMatchingNGrams: 3`, `minimumWords: 20`).
- **Auth required:** Yes (`protect`)
- **Required role:** Any (`student`, `instructor`)
- **Success (`200`):**
  ```json
  {
    "success": true,
    "data": {
      "_id": "<ObjectId>",
      "key": "global",
      "ngramSize": 3,
      "similarityThreshold": 30,
      "minimumMatchingNGrams": 3,
      "minimumWords": 20,
      "createdAt": "<ISO8601>",
      "updatedAt": "<ISO8601>"
    },
    "settings": { "...same object as data" }
  }
  ```
- **Errors:** `401`, `500` (`"Unable to fetch settings"`)

### 5.2 `PUT /api/settings`
Updates global settings. If `ngramSize`, `similarityThreshold`, or `minimumMatchingNGrams` changed, runs `syncSimilarityAfterSettingsUpdate()` (rolls back settings and submissions on error).
- **Auth required:** Yes (`protect`)
- **Required role:** `instructor`
- **Request body (`application/json`):** At least one of:
  ```json
  {
    "ngramSize": "integer 1..10 (optional)",
    "similarityThreshold": "number 0..100 (optional)",
    "minimumWords": "integer 5..5000 (optional)",
    "minimumMatchingNGrams": "integer >= 1 (optional)"
  }
  ```
- **Success (`200`):**
  ```json
  {
    "success": true,
    "message": "Settings updated successfully",
    "data": { "...updated settings" },
    "settings": { "...updated settings" }
  }
  ```
- **Errors:**
  - `400`: `"N-gram size must be an integer between 1 and 10"` | `"Similarity threshold must be a number between 0 and 100"` | `"Minimum words must be an integer between 5 and 5000"` | `"Minimum matching N-grams must be a positive integer"` | `"Provide at least one setting to update"`
  - `401`, `403`, `500` (`"Unable to recalculate submissions and reports for the updated settings"` | `"Unable to update settings"`)
