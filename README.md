# OpsPulse — Cloud Incident & Service Health Tracker

> **MERN Stack Technical Assessment Submission** for the Software Developer Intern role at **Frigga Cloud Labs**.

**OpsPulse** is a lightweight, full-stack incident management and service health tracker built with **MongoDB, Express.js, React.js, and Node.js**. It helps small engineering and DevOps teams track cloud services, log and triage production incidents, maintain an audit timeline of investigation updates, monitor resolution metrics (MTTR), and share a live public status board.

---

## Problem Statement

Early-stage engineering teams frequently track outages across scattered chat threads and spreadsheets. Critical context—affected services, current owners, status transitions, and root-cause notes—gets lost, making postmortems and availability communication slow and error-prone.

**OpsPulse** solves this with one focused workspace:
- A single registry of monitored cloud services and their live health (`operational`, `degraded`, `outage`).
- Structured incident workflows (`open` → `investigating` → `resolved`) with human-readable IDs (`INC-1001`, `INC-1002`, ...) and immutable timeline entries.
- Real-time reliability metrics aggregated directly in MongoDB (active counts by severity, 7-day trend, and Mean Time to Resolve).
- A clean, read-only public status page (`/status`) requiring no authentication.

---

## Features & Functionality

### 1. Authentication & Security
- Engineer registration and sign-in with **bcrypt** password hashing and **JWT** bearer tokens.
- Protected workspace API routes (`requireAuth` middleware) and session hydration via `GET /api/auth/me`.
- One-click **Continue as Demo Engineer** option backed by the seeded demo account (`demo@opspulse.dev` / `Demo@1234`).
- Security headers via **Helmet** and configurable **CORS**.

### 2. Service Registry (`/services`)
- Full CRUD for cloud services (`name`, `slug`, `environment`, `status`, `owner`, `repoUrl`, `description`).
- Quick inline health status switcher (`operational` / `degraded` / `outage`).
- Live active-incident count per service computed via MongoDB aggregation.
- Referential integrity guard: blocks deleting a service that still has linked incidents (`409 Conflict`).

### 3. Incident Management & Workflow (`/incidents`, `/incidents/:id`)
- Full CRUD with **search** (key, title, summary, assignee), **multi-facet filters** (status, severity, service), and **pagination**.
- Atomic sequential incident keys (`INC-1001`, `INC-1002`, ...) generated via a MongoDB counter collection.
- Automatic service escalation when high (`degraded`) or critical (`outage`) incidents are logged.
- Dedicated incident detail workspace with:
  - Status workflow transitions (`open` → `investigating` → `resolved`), automatically recording or clearing `resolvedAt`.
  - Root-cause / postmortem editor.
  - Append-only **Activity Timeline** for investigation updates.
  - Safe deletion with confirmation dialog.

### 4. Operational Dashboard (`/`)
- MongoDB aggregation-powered KPI cards: Active Incidents, Services Operational, Resolved Incidents, and Avg. Resolution Time (MTTR).
- 7-day incident volume bar chart (zero-filled across missing days).
- Active incident breakdown by severity (`critical`, `high`, `medium`, `low`).
- Recent incidents table and live service health snapshot.

### 5. Public Status Board (`/status`)
- Unauthenticated, shareable status page displaying overall platform health banner, component status list, active incidents with latest update, and recently resolved postmortems.

### 6. Validation & Error Handling
- Request payload validation via **Zod** middleware returning field-level `400` errors.
- Centralized Express error handler mapping Mongoose `CastError` (`400`), `ValidationError` (`400`), MongoDB duplicate key `11000` (`409`), malformed JSON (`400`), and unexpected errors (`500`, hiding stack details in production).
- Client-side loading states, empty states, inline error banners, and dismissible toast notifications.

---

## Technologies Used

| Layer | Technologies |
| :--- | :--- |
| **Database** | MongoDB 7, Mongoose 8 (indexes, references, aggregation pipelines) |
| **Backend** | Node.js (ESM), Express.js 4, Zod, JSON Web Tokens (`jsonwebtoken`), `bcryptjs`, Helmet, CORS, Morgan |
| **Frontend** | React 18, Vite 6, React Router 6, Lucide React icons, custom responsive Vanilla CSS design system |
| **Testing** | Node.js built-in test runner (`node --test`), Supertest |
| **Tooling** | Docker Compose (local MongoDB 7), npm scripts |

---

## Application Architecture

```mermaid
flowchart LR
  User["Browser (React + Vite :5173)"] -->|"REST JSON + Bearer JWT (/api/*)"| API["Express API (:5000)"]
  API --> Middleware["Helmet · CORS · Zod Validate · JWT Auth · Error Handler"]
  Middleware --> Controllers["Controllers (Auth · Services · Incidents · Dashboard)"]
  Controllers --> Mongoose["Mongoose Models (User · Service · Incident · Counter)"]
  Mongoose --> Mongo[("MongoDB 7 (:27017)")]
```

### Project Structure

```text
opspulse/
├── docker-compose.yml              # Local MongoDB 7 container
├── package.json                    # Root convenience scripts
├── backend/
│   ├── .env.example                # Environment variable template
│   ├── scripts/
│   │   └── seed.js                 # Idempotent demo user + 6 services + 8 incidents
│   ├── src/
│   │   ├── app.js                  # Testable Express app factory
│   │   ├── server.js               # Server entry point + graceful shutdown
│   │   ├── config/                 # env.js, db.js
│   │   ├── models/                 # User.js, Service.js, Incident.js, Counter.js
│   │   ├── validators/             # Zod schemas (auth, service, incident)
│   │   ├── middleware/             # auth.js, validate.js, errorHandler.js
│   │   ├── controllers/            # Business logic & MongoDB aggregations
│   │   ├── routes/                 # Modular Express routers
│   │   └── utils/                  # AppError.js, asyncHandler.js
│   └── tests/
│       └── api.test.js             # 16 end-to-end API & DB integration tests
└── frontend/
    ├── index.html                  # Fonts & SEO metadata
    ├── vite.config.js              # Dev proxy (/api -> http://localhost:5000)
    └── src/
        ├── index.css               # Design tokens & responsive Vanilla CSS
        ├── api/client.js           # Unified fetch wrapper + token injection
        ├── context/AuthContext.jsx # Session state & auth actions
        ├── components/             # Layout, StatusBadge, Modal, ConfirmDialog, Toast, MetricCard
        ├── pages/                  # Login, Dashboard, Incidents, IncidentDetail, Services, StatusBoard
        └── utils/format.js         # Date, duration (MTTR), and display helpers
```

---

## API Reference

| Method | Endpoint | Auth | Description |
| :--- | :--- | :---: | :--- |
| `GET` | `/api/health` | Public | API and MongoDB connection health check |
| `GET` | `/api/public/status` | Public | Public status board snapshot |
| `POST` | `/api/auth/register` | Public | Register a new engineer account |
| `POST` | `/api/auth/login` | Public | Authenticate and receive JWT token |
| `GET` | `/api/auth/me` | JWT | Fetch current authenticated user |
| `GET` | `/api/dashboard/summary` | JWT | KPI totals, 7-day trend, severity breakdown, MTTR |
| `GET` | `/api/services` | JWT | List services with live active-incident counts |
| `GET` | `/api/services/:id` | JWT | Get single service by ID |
| `POST` | `/api/services` | JWT | Register a new cloud service |
| `PATCH` | `/api/services/:id` | JWT | Update service metadata or health status |
| `DELETE` | `/api/services/:id` | JWT | Delete service (blocked if incidents reference it) |
| `GET` | `/api/incidents` | JWT | List incidents (search, status/severity/service filters, pagination) |
| `GET` | `/api/incidents/:id` | JWT | Get incident details with full timeline |
| `POST` | `/api/incidents` | JWT | Create incident with atomic `INC-xxxx` ID |
| `PATCH` | `/api/incidents/:id` | JWT | Update fields, status, assignee, or root cause |
| `POST` | `/api/incidents/:id/timeline` | JWT | Append timeline note (optionally transitioning status) |
| `DELETE` | `/api/incidents/:id` | JWT | Permanently delete incident |

---

## Setup & Installation

### Prerequisites
- **Node.js** 18+ (tested with Node 22)
- **npm** 9+
- **MongoDB** 7+ (local installation, **Docker Compose**, or **MongoDB Atlas** URI)

### 1. Clone & install dependencies

```bash
git clone <your-repo-url>
cd opspulse
npm run install:all
```

### 2. Configure environment variables

```bash
cp backend/.env.example backend/.env
```

Update `backend/.env` if needed:

```env
NODE_ENV=development
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/opspulse
JWT_SECRET=replace-with-a-strong-random-secret
JWT_EXPIRES_IN=7d
CLIENT_ORIGIN=http://localhost:5173
```

### 3. Start MongoDB & seed sample data

If using Docker:

```bash
docker compose up -d
```

Then seed the demo account, 6 cloud services, and 8 realistic incidents (safe to re-run):

```bash
npm run seed
```

Demo login credentials:
- **Email:** `demo@opspulse.dev`
- **Password:** `Demo@1234`

---

## Running the Application

Open two terminals from the project root:

```bash
# Terminal 1 — Express backend (http://localhost:5000)
npm run dev:backend

# Terminal 2 — React + Vite frontend (http://localhost:5173)
npm run dev:frontend
```

- **Workspace:** http://localhost:5173
- **Public Status Board:** http://localhost:5173/status
- **API Health Check:** http://localhost:5000/api/health

### Production Frontend Build

```bash
npm run build
```

---

## Testing & Debugging

### Automated Integration Tests

The backend includes **16 automated integration tests** covering health/public routes, authentication guards, Zod validation errors, duplicate key handling (`409`), invalid ObjectId handling (`400`), service CRUD & delete protection, incident creation & automatic escalation, timeline status transitions, search/filtering, and MongoDB dashboard aggregations (including MTTR).

Run them against MongoDB (uses an isolated `opspulse_test` database and drops it automatically afterward):

```bash
npm test
```

Latest verified result: `16 pass, 0 fail` in ~1.4s.

### Notable Bug Found & Fixed During Testing
- **Issue:** On a fresh database, `Counter.findByIdAndUpdate(name, { $inc: { seq: 1 } }, { upsert: true, setDefaultsOnInsert: true })` produced `INC-1` instead of `INC-1001` because MongoDB's `$inc` initialized the missing `seq` field to `0`, overriding Mongoose's schema default (`1000`).
- **Fix:** Updated [`backend/src/models/Counter.js`](backend/src/models/Counter.js) to initialize the document with `{ $setOnInsert: { seq: startAt } }` before atomically incrementing with `$inc: { seq: 1 }`. Re-ran the full suite to confirm `INC-1001` is generated cleanly.

### Screenshots / Demo

![OpsPulse Public Status Board](docs/screenshots/status-board.png)

> **TODO before submitting:** Add screenshots of the Login screen, Operational Dashboard, Incident Detail timeline, and Service Registry inside `docs/screenshots/` (or link a short screen recording / deployed demo URL).

---

## Deployment (Free Tier: Atlas + Render + Vercel)

1. **MongoDB Atlas (Database):** Create a free M0 cluster and copy the connection string (`MONGODB_URI`).
2. **Render (Backend API — `render.yaml` included):**
   - Connect your GitHub repository as a **Web Service** (`rootDir: backend`, `buildCommand: npm install`, `startCommand: npm start`).
   - Set env vars: `NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET` (auto-generated via Blueprint), and `CLIENT_ORIGIN` (your Vercel URL).
   - Seed once: run `MONGODB_URI="<atlas-uri>" npm run seed` from your terminal.
3. **Vercel (Frontend — `frontend/vercel.json` included):**
   - Import the repo with **Root Directory:** `frontend`, **Build Command:** `npm run build`, **Output Directory:** `dist`.
   - Set env var: `VITE_API_BASE_URL=https://<your-render-service>.onrender.com/api`.
   - Deploy—SPA routes (`/login`, `/incidents/:id`, `/services`, `/status`) are handled by `frontend/vercel.json`.

---

## Known Limitations
- **Single-tenant workspace:** All authenticated users share the same pool of services and incidents (role-based permissions between `engineer` and `lead` are modeled in `User` but not yet enforced on routes).
- **No real-time push:** Dashboard and status board refresh on demand or navigation rather than via WebSockets / Server-Sent Events.
- **No automated frontend tests yet:** Backend API and DB operations have automated integration tests; UI flows were verified manually in the browser.
- **No email/Slack alerting:** Escalations update MongoDB service health status inside the app without dispatching external webhooks.
- **Auto-recovery status not automatic:** Resolving the last active incident on a service does not automatically reset the service back to `operational` so engineers explicitly confirm health first.

---

## AI Development Experience (Code0 VS Code Extension)

> **Important before submitting:** Replace the placeholders below with the **actual** results from your own session using the [Code0 VS Code Extension](https://marketplace.visualstudio.com/items?itemName=frigga.code0). Only document tasks you personally ran and independently verified!

### Overview
_Summarize briefly how you set up Code0 in VS Code, how it fit into your workflow, and how you reviewed its suggestions before keeping any changes._

### Specific Code0 Tasks (Document 3–5)

1. **Task 1 — Reviewing `backend/src/models/Counter.js` & atomic sequence safety**
   - **How Code0 helped:** _[Paste prompt/assistance summary from your Code0 session — e.g., ask Code0 to review `nextSequence` for race conditions under concurrent incident creation and suggest a single-query or transaction-safe improvement.]_
   - **What I independently verified:** _[e.g., ran `npm test` and verified `INC-1001` generation and concurrent `POST /api/incidents` calls.]_
   - **Outcome:** _[Keep/modify note.]_

2. **Task 2 — Auditing `backend/src/controllers/dashboardController.js` aggregation pipelines**
   - **How Code0 helped:** _[Ask Code0 to explain the `$subtract` MTTR calculation and `$dateToString` 7-day trend pipeline and check timezone edge cases.]_
   - **What I independently verified:** _[Compare dashboard KPI totals against MongoDB documents using `mongosh` or Compass.]_
   - **Outcome:** _[...]_

3. **Task 3 — Adding frontend unit tests or accessibility improvements in `frontend/src/components/Modal.jsx` & `IncidentsPage.jsx`**
   - **How Code0 helped:** _[Ask Code0 to review keyboard focus trapping / ARIA attributes or generate Vitest tests for `StatusBadge` / `format.js`.]_
   - **What I independently verified:** _[Tested keyboard navigation (`Tab`, `Escape`) in browser and ran the test suite.]_
   - **Outcome:** _[...]_

4. **Task 4 — Refactoring repeated status handling or adding a service-resolution helper**
   - **How Code0 helped:** _[Ask Code0 to extract query-building / regex-escaping logic into a shared helper in `backend/src/utils/` or add query validation with Zod.]_
   - **What I independently verified:** _[Re-ran `npm test` and checked filtered search responses manually.]_
   - **Outcome:** _[...]_

5. **Task 5 — Adding RBAC or extra edge-case integration tests in `backend/tests/api.test.js`**
   - **How Code0 helped:** _[Ask Code0 to suggest missing negative test cases (e.g., expired JWT, malformed JSON body, invalid `serviceId` reference, pagination boundary).]_
   - **What I independently verified:** _[Ran `npm test` and confirmed every new test passes for the expected HTTP status code.]_
   - **Outcome:** _[...]_
