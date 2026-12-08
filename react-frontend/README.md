# PlagiGuard React Frontend (`react-frontend/`)

React + Vite application for student and instructor workflows, converted from the original vanilla HTML/CSS/JS frontend (`CE1/`). The `CE1/` frontend and `CE2/` backend remain separate directories.

## Run locally

1. Install Node.js and ensure the PlagiGuard backend is running.
2. From this folder, install dependencies:

   ```sh
   npm install
   ```

3. Copy `.env.example` to `.env` and set `VITE_API_BASE_URL` to the backend API root (for example, `http://localhost:5000/api`). Do not put credentials or JWT secrets in this file.
4. Start Vite:

   ```sh
   npm run dev
   ```

## Checks

Run these commands from `react-frontend/`:

```sh
npm test
npm run lint
npm run build
```

## Implemented workflows

- Login uses `POST /api/auth/login` with `{ email, password }`. The existing backend returns a token and a user with `id`, `name`, `email`, and `role` (`student` or `instructor`).
- Axios sends the saved token as `Authorization: Bearer <token>`. The session is held in `sessionStorage`.
- Students use `GET /api/assignments`, `GET /api/submissions/my`, `GET /api/settings`, and `POST /api/submissions`.
- Instructors use `GET /api/assignments`, `POST /api/assignments`, and `GET /api/assignments/:id/similarity-report`.
- The report threshold slider filters displayed backend pairs; it does not recalculate scores or alter backend flagged status.
- Backend authorization remains the source of truth. Frontend route guards are for navigation and UX only.

## Integration dependency

Live login and data workflows require a reachable backend and working database connection. The frontend build and local logic tests do not require database access. Person 3 should verify end-to-end workflows with valid test accounts and backend connectivity.
