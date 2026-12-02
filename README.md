# Online Examination & Assessment Platform

A full-stack web application where admins manage users and classes, teachers build question banks and schedule exams, and students take timed exams with automatic and manual evaluation, results and analytics.

**Stack:** React (Vite) | Node.js + Express | MongoDB + Mongoose | JWT + bcrypt | Tailwind CSS | Recharts

## Features

| Module | Highlights |
|---|---|
| Authentication | Student registration, login for all roles, JWT, bcrypt hashing, logout (audited), protected routes, role-based dashboards, profile, change password |
| Question bank | CRUD for MCQ, True/False, Short answer; subject, topic, difficulty, marks; search and filters; questions used in exams cannot be deleted |
| Exam management | Create/edit/delete, instructions, pick questions with per-exam marks and order, duration, start/end window, negative marking, assign to classes, publish/unpublish, result-release mode |
| Student exam | Instructions page, server-controlled countdown, palette, previous/next, mark for review, autosave, confirmation dialog, auto-submit at zero, resume after refresh |
| Evaluation | Instant MCQ/True-False scoring (with optional negative marking), manual grading of short answers with feedback, result released per the exam's setting |
| Results & analytics | Student history, subject-wise and exam-wise performance, question-wise accuracy, average/highest/lowest, score distribution, CSV reports |
| Admin | Stats, user management (roles, activate/deactivate), classes and students, exam and attempt monitoring, audit logs |
| Audit logs | Login, exam create/publish, start, submit, auto-submit, manual evaluation, role changes (and more) |

## Project structure

```
online-examination-platform/
├── client/            React app (Vite + Tailwind)
│   └── src/ components, context, hooks, layouts, pages, routes, services, utils
├── server/            Express API
│   ├── config/ controllers/ middleware/ models/ routes/ services/ utils/ validators/
│   ├── seed/seed.js   demo data
│   ├── tests/         integration tests
│   ├── app.js         Express app (no listen, testable)
│   └── server.js      entry point (DB connect, listen, auto-submit sweeper)
└── docs/              API, architecture/diagrams, testing, academic report, viva Q&A
```

## Prerequisites

- Node.js 18 or newer
- MongoDB: a local install (https://www.mongodb.com/try/download/community) **or** a free MongoDB Atlas cluster
- Git, VS Code (recommended), Postman (for API testing)

## Setup

```bash
# 1. Install dependencies for both apps
npm run install:all

# 2. Configure the server
cd server
cp .env.example .env        # Windows: copy .env.example .env
# Edit .env: set MONGO_URI and a long random JWT_SECRET, e.g.
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
cd ..

# 3. Load demo data (WARNING: wipes the collections in the configured database)
npm run seed

# 4. Run (two terminals)
npm run dev:server     # API on http://localhost:5000
npm run dev:client     # App on http://localhost:5173
```

In development the Vite dev server proxies `/api` to port 5000, so no extra client configuration is needed.

### Environment variables (`server/.env`)

| Variable | Description | Default |
|---|---|---|
| `NODE_ENV` | `development`, `production` or `test` | `development` |
| `PORT` | API port | `5000` |
| `MONGO_URI` | MongoDB connection string | `mongodb://127.0.0.1:27017/online_exam` |
| `JWT_SECRET` | Secret used to sign tokens. **Required in production** (the server refuses to start without it) | dev-only fallback |
| `JWT_EXPIRES_IN` | Token lifetime | `1d` |
| `CLIENT_URL` | Allowed browser origin(s), comma-separated (CORS) | `http://localhost:5173` |
| `SUBMIT_GRACE_SECONDS` | Extra seconds after the deadline in which the final submit payload is still accepted | `10` |
| `SWEEP_INTERVAL_SECONDS` | How often expired attempts are auto-submitted | `30` |

`client/.env` (optional): `VITE_API_URL` - full API URL (e.g. `https://your-api.onrender.com/api`) for production builds.

### MongoDB connection

- **Local:** start `mongod`, keep the default `MONGO_URI`.
- **Atlas:** create a free cluster, add a database user, allow your IP (or `0.0.0.0/0` for demos), choose *Connect > Drivers* and copy the string, replacing `<password>` and adding the database name:
  `mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/online_exam?retryWrites=true&w=majority`

## Demo accounts (created by `npm run seed`)

| Role | Email | Password |
|---|---|---|
| Admin | admin@exam.com | Admin@123 |
| Teacher | teacher1@exam.com (also teacher2@exam.com) | Teacher@123 |
| Student | student1@exam.com ... student6@exam.com | Student@123 |

These are for local demonstration only. Never seed demo accounts in a public deployment (the seed refuses to run in production without `--force`).

**Sample data:** 2 classes, 6 students, 24 questions across 4 subjects and 4 exams:
- *Database Systems Mid-Term* - finished, results immediate, 6 evaluated attempts (analytics are populated)
- *Operating Systems Quiz* - **live now**, negative marking, short answers; two seeded submissions are waiting for the teacher to grade. Log in as `student1` to take it
- *Computer Networks Final* - upcoming, manual result release
- *Discrete Mathematics Practice Test* - draft (teacher2)

## Suggested demo flow

1. Log in as **student1**, open *Operating Systems Quiz*, read instructions, start, answer, refresh the page (the timer and answers persist), submit.
2. Log in as **teacher1**: *Evaluation* shows pending short answers; grade them. Check *Analytics* and download a CSV.
3. Log in as **admin**: dashboard stats, *Users* (change a role), *Audit Logs* (see the activity you just generated).

## Running the automated tests

```bash
cd server
npm test
```

Uses `mongodb-memory-server` (downloads a MongoDB binary the first time; needs internet once). See `docs/TESTING.md`.

## Deployment

### 1. Database - MongoDB Atlas
Create a cluster and database user (see above). Network access: allow your host's outbound IPs (or `0.0.0.0/0` for a student project). Copy the connection string.

### 2. API - Render (or Railway)
- New **Web Service** from your GitHub repo, **Root directory:** `server`
- Build command: `npm install` | Start command: `npm start`
- Environment: `NODE_ENV=production`, `MONGO_URI=<atlas string>`, `JWT_SECRET=<long random>`, `CLIENT_URL=https://<your-frontend-domain>`
- Check `https://<api-host>/api/health`
- Optionally run the seed once from your own machine by pointing `MONGO_URI` at Atlas and running `npm run seed -- --force` (this wipes that database, so only for a fresh demo DB).
- Free instances sleep when idle; the first request can take ~30-60 s. Note the auto-submit sweeper only runs while the service is awake; expired attempts are also finalized lazily when a student or teacher next touches them.

### 3. Frontend - Vercel (or Netlify)
- New project from the repo, **Root directory:** `client`, framework preset *Vite*
- Environment: `VITE_API_URL=https://<api-host>/api`
- Build: `npm run build`, output `dist`. `vercel.json` and `public/_redirects` already provide the SPA fallback so refreshing on any route works.
- Then set the API's `CLIENT_URL` to the final frontend URL.

## GitHub upload

```bash
cd online-examination-platform
git init
git add .
git commit -m "Online Examination & Assessment Platform"
git branch -M main
git remote add origin https://github.com/<your-username>/online-examination-platform.git
git push -u origin main
```

`.gitignore` already excludes `node_modules` and every `.env` file. Before pushing run `git status` and confirm no `.env` is listed.

## Security notes

- Passwords hashed with bcrypt (`bcryptjs`, 10 rounds); never returned by the API.
- JWT verified on every request and the user is reloaded from the database, so deactivation and role changes apply immediately.
- Authorization is enforced on the server (role middleware + ownership checks); the UI hiding links is only a convenience.
- All input validated with zod; Mongo operators cannot be injected through validated bodies/queries.
- `helmet`, CORS allow-list, login/register rate limiting, 1 MB body limit.
- Students never receive `correctAnswer`/`explanation` until a result is released.
- CSV exports neutralise spreadsheet formula injection.

Known trade-offs (see `docs/ACADEMIC_REPORT.md`, *Limitations*): the JWT is kept in `localStorage` (simple, but exposed to XSS; httpOnly cookies are the hardened alternative); the server uses a standalone-MongoDB-compatible design (no multi-document transactions); there is no proctoring (tab-switch detection, webcam).
