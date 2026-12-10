# PlagiGuard

## Plagiarism & Similarity Detection Platform for Academic Integrity

PlagiGuard is a full-stack academic assignment management and similarity detection platform with separate **Student** and **Instructor** workspaces.

- **Students** can register, log in, browse coursework, submit assignments (typed text or `.pdf` / `.docx` / `.txt` file upload), review similarity scores and matching n-grams, and view instructor marks and feedback.
- **Instructors** can create, edit, and delete assignments, inspect assignment-scoped similarity reports with threshold filtering and pagination, review individual submissions and matching passages, configure similarity engine settings, and record marks and feedback.

Similarity detection uses **text normalization, tokenization, N-gram generation, and Jaccard similarity calculation**, with assignment-scoped, cross-student comparison and persisted MongoDB similarity reports.

### Live Deployment Links
- CE1 Frontend (Netlify): [https://plagiguard.netlify.app](https://plagiguard.netlify.app)
- CE2 Backend (Render): [https://plagiguard-backend-1.onrender.com](https://plagiguard-backend-1.onrender.com)
- React Frontend: [https://plagiguard-react.netlify.app/](https://plagiguard-react.netlify.app/)

---

## 1. Project Folder Structure

```text
PlagiGuard/
├── CE1/              # Vanilla HTML5, CSS3, JavaScript frontend + REST API client
├── CE2/              # Node.js, Express, MongoDB (Mongoose) MVC backend & all API endpoints
├── react-frontend/   # Functional React 19 + Vite frontend converted from CE1
├── README.md         # Main project documentation
└── .gitignore        # Git ignore rules
```

### Module Overview
- **`CE1/`** — Original multi-page HTML, CSS, and Vanilla JS application (`html/`, `student/`, `instructor/`, `css/`, `js/`, `assets/`) integrated with the backend REST API (`CE1/js/api.js`, `CE1/js/app.js`) for persistent data storage.
- **`CE2/`** — Express v5 + Mongoose v9 REST backend structured with MVC folders (`config/`, `models/`, `controllers/`, `routes/`, `middleware/`, `services/`), file upload extraction (`pdfjs-dist`, `mammoth`, `file-type`, `multer`), similarity engine (`similarityService.js`), and automated test suites (`runTests.js`, `testSimilarity.js`).
- **`react-frontend/`** — React 19 + Vite + React Router v7 + Axios + Bootstrap 5 single-page application (`src/components/`, `src/context/`, `src/pages/`, `src/services/`, `src/styles/`, `src/utils/`, `tests/`).

---

## 2. System Architecture & Technologies

```text
┌─────────────────────────────────────────────────────────────┐
│                    Frontend Clients                         │
│ CE1/ (HTML5, CSS3, Vanilla JS) | react-frontend/ (React+Vite)│
│        Port 8080 (static)      |       Port 5173 (Vite)     │
└──────────────────────────────┬──────────────────────────────┘
                               │ HTTP / JSON & Multipart REST APIs
                               │ Authorization: Bearer <JWT>
┌──────────────────────────────▼──────────────────────────────┐
│                 CE2/ Express MVC Backend                    │
│                 (Node.js REST API Server)                   │
│                         Port: 5000                          │
├─────────────────────────────────────────────────────────────┤
│ • Auth & Role Middleware (protect, authorizeRoles)          │
│ • Upload Pipeline (multer, fileValidator, textExtractor)    │
│ • Assignment & Similarity Report Controller                 │
│ • Submission & Grading Controller                           │
│ • Similarity Engine (Tokenize, N-Grams, Jaccard)            │
│ • Settings & Profile Controllers                            │
└──────────────────────────────┬──────────────────────────────┘
                               │ Mongoose ODM
┌──────────────────────────────▼──────────────────────────────┐
│                     MongoDB Database                        │
│              (MongoDB Atlas or Local MongoDB)               │
│  Collections: users, assignments, submissions,              │
│    settings, similarityreports, similarityreportpairs       │
└─────────────────────────────────────────────────────────────┘
```

### Technologies Used
- **CE1 (Vanilla Frontend):** HTML5, CSS3, Vanilla JavaScript (ES6+), Fetch API.
- **CE2 (Backend):** Node.js (v18+), Express.js (v5), MongoDB & Mongoose (v9), `jsonwebtoken`, `bcryptjs`, `multer`, `file-type`, `pdfjs-dist`, `mammoth`, `cors`, `dotenv`.
- **react-frontend (React Frontend):** React 19, Vite 8, React Router DOM 7, Axios, Bootstrap 5, `oxlint`, `node --test`.

---

## 3. Backend API Overview (`CE2/`)

### Health & Diagnostics
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Verify server health |
| `GET` | `/api/protected` | Authenticated | Verify JWT protection |
| `GET` | `/api/student/dashboard` | Student | Student role-guard check |
| `GET` | `/api/instructor/dashboard` | Instructor | Instructor role-guard check |

### Authentication & Profile (`/api/auth`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register a new student account (password $\ge 8$ chars) |
| `POST` | `/api/auth/login` | Public | Authenticate user and return 1-day signed JWT |
| `GET` | `/api/auth/profile` | Authenticated | Get authenticated user profile |
| `PATCH` | `/api/auth/profile` | Authenticated | Update display `name` and `profileImageUrl` |

### Assignments & Reports (`/api/assignments`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/assignments` | Authenticated | List assignments (students see all; instructors see own) |
| `GET` | `/api/assignments/:id` | Authenticated | Fetch single assignment details |
| `POST` | `/api/assignments` | Instructor | Create assignment (`title`, `course`, `description`, `dueDate`, `maxMarks`, `minWords`) |
| `PUT` | `/api/assignments/:id` | Instructor (Owner) | Update own assignment |
| `DELETE` | `/api/assignments/:id` | Instructor (Owner) | Delete own empty assignment |
| `GET` | `/api/assignments/:id/similarity-report` | Instructor (Owner) | Get or refresh persisted assignment-wise similarity report (`allPage`, `allLimit`, `flaggedPage`, `flaggedLimit`, `refresh`) |

### Submissions & Grading (`/api/submissions`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/submissions` | Student | Submit text (`application/json`) or `.pdf`/`.docx`/`.txt` file (`multipart/form-data`); runs similarity analysis |
| `GET` | `/api/submissions/my` | Student | List logged-in student's submissions |
| `GET` | `/api/submissions/reports` | Instructor | List submissions and pairwise comparisons for instructor's assignments |
| `GET` | `/api/submissions/reports/pairwise` | Instructor | List pairwise comparisons across instructor's assignments |
| `GET` | `/api/submissions/assignment/:assignmentId` | Instructor (Owner) | List submissions for a specific assignment |
| `GET` | `/api/submissions/:id` | Student (Own) / Instructor (Owner) | Fetch submission text, matching n-grams, and analysis |
| `PATCH` | `/api/submissions/:id` | Student (Owner) | Update ungraded submission text/filename and re-analyze |
| `PATCH` | `/api/submissions/:id/grade` | Instructor (Owner) | Record `marks`, `feedback`, `status`, and `markedAt` |

### Similarity Settings (`/api/settings`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/settings` | Authenticated | Retrieve global similarity configuration |
| `PUT` | `/api/settings` | Instructor | Update `ngramSize`, `similarityThreshold`, `minimumMatchingNGrams`, `minimumWords` and recalculate submissions/reports |

---

## 4. Similarity Detection Algorithm

```text
Student Submission Text (typed or extracted from PDF/DOCX/TXT)
          ↓
     Tokenization  (lowercase, strip non-alphanumeric, split whitespace)
          ↓
   N-Gram Generation  (unique sliding windows of N words; default N = 3)
          ↓
  Assignment-Scoped Pairwise Comparison  (same assignment, different students)
          ↓
   Jaccard Similarity  J(A, B) = |A ∩ B| / |A ∪ B| × 100%
          ↓
    Threshold Check  (score ≥ similarityThreshold AND shared n-grams ≥ minimumMatchingNGrams)
          ↓
Flagged / Submitted Status + Persisted SimilarityReport
```

---

## 5. Prerequisites & Environment Setup

### Prerequisites
- **Node.js** `v18+` and **npm** `v9+`
- **MongoDB** (MongoDB Atlas URI or local MongoDB instance)

### Environment Files
1. **Backend (`CE2/.env`):** Copy `CE2/.env.example` to `CE2/.env` and configure:
   ```env
   PORT=5000
   MONGODB_URI=mongodb://127.0.0.1:27017/plagiguard
   JWT_SECRET=your_secure_jwt_secret_key

   # Local development instructor setup (never commit real passwords)
   INSTRUCTOR_NAME=Local Instructor
   INSTRUCTOR_EMAIL=instructor@plagiguard.local
   INSTRUCTOR_PASSWORD=replace_with_a_strong_password
   ```
2. **React Frontend (`react-frontend/.env`):** Copy `react-frontend/.env.example` to `react-frontend/.env` and configure:
   ```env
   VITE_API_BASE_URL=http://localhost:5000/api
   ```
*(Never commit `.env` files or credentials to version control.)*

---

## 6. Installation & Run Commands

### 1. Run `CE2/` (Backend API)
```bash
cd CE2
npm install
# Start server (http://localhost:5000)
npm start
# Or development watch mode:
npm run dev
```

### Creating a Local Instructor Account (Development Only)
Public registration (`POST /api/auth/register` and the React `/register` page) intentionally creates **student** accounts only. To log in as an instructor during local development:

1. Ensure `CE2/.env` points to your **local** MongoDB database (`mongodb://127.0.0.1:27017/plagiguard` or `localhost`) and `NODE_ENV` is not `production`.
2. Set `INSTRUCTOR_EMAIL`, `INSTRUCTOR_PASSWORD` (at least 8 characters), and optionally `INSTRUCTOR_NAME` in `CE2/.env` or your shell environment.
3. Run the local setup script from `CE2/`:
   ```bash
   cd CE2
   npm run seed:instructor
   # Or:
   node createInstructor.js
   ```
4. Sign in at the React `/login` page using that email and password.

**Safety guarantees:**
- The script refuses to run if `NODE_ENV=production`, in hosted deployment environments, or against remote/Atlas (`mongodb+srv://`) or production-named databases.
- Passwords are hashed with `bcryptjs` (cost 12) and are never printed to logs.
- Duplicate accounts with the same email are prevented.

### 2. Run `react-frontend/` (React + Vite Frontend)
```bash
cd react-frontend
npm install
# Start Vite dev server (http://localhost:5173)
npm run dev
# Or build production bundle into react-frontend/dist/:
npm run build
```

### 3. Run `CE1/` (Vanilla HTML/CSS/JS Frontend)
From the project root (`PlagiGuard/`):
```bash
python -m http.server 8080
# Or:
npx serve -l 8080 .
```
Open `http://localhost:8080/CE1/html/index.html` or `http://localhost:8080/CE1/html/login.html`.

---

## 7. Testing Instructions

### `CE2/` Backend Tests
With MongoDB reachable and the `CE2` server running on `http://localhost:5000` (and `testinstructor@plagiguard.local` seeded):
```bash
cd CE2
npm test
```
To run the standalone similarity scoping test suite:
```bash
cd CE2
node testSimilarity.js
```

### `react-frontend/` React Frontend Checks
```bash
cd react-frontend
npm run lint
npm test
npm run build
```

---

## 8. Security & Data Protection Features

- **JWT Authentication:** Protected endpoints verify signed `Bearer` tokens and confirm the user still exists in MongoDB.
- **Role-Based Authorization:** `authorizeRoles` separates `student` and `instructor` actions across routes.
- **IDOR & Ownership Scoping:** Students can access only their own submissions; instructors can modify, delete, view reports for, or grade only assignments they created.
- **Tamper Prevention:** Instructors cannot edit submission text; students cannot modify submissions once graded.
- **Validated Uploads & Input Bounds:** Uploaded `.pdf`, `.docx`, and `.txt` files are validated by extension, MIME type, magic bytes, and size ($\le 10$ MB), returning clean JSON `400`/`413` responses without leaking stack traces.
