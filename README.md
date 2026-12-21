<div align="center">

# SupportDesk

**Full-Stack Internal IT Ticketing & Incident Management System**

[![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![Express](https://img.shields.io/badge/Express-5.x-000000?logo=express&logoColor=white)](https://expressjs.com/)
[![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose%209-47A248?logo=mongodb&logoColor=white)](https://www.mongodb.com/)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=0f172a)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)](https://vite.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Tests](https://img.shields.io/badge/Tests-40%20Passing%20(Jest)-C21325?logo=jest&logoColor=white)](./backend/tests)

*Built for secure, role-based IT support workflows with JWT cookie authentication, atomic ticket numbering, enforced status transitions, MongoDB aggregation analytics, and a complete audit trail.*

</div>

---

## Table of Contents

- [Overview](#overview)
- [Role Capabilities](#role-capabilities)
- [Architecture & Data Flows](#architecture--data-flows)
- [Project Structure](#project-structure)
- [Quick Start](#quick-start)
- [Seeded Accounts](#seeded-accounts)
- [API Reference](#api-reference)
- [Database & Viewing Data](#database--viewing-data)
- [Environment Variables](#environment-variables)
- [Testing](#testing)
- [Troubleshooting](#troubleshooting)
- [Deployment Notes](#deployment-notes)
- [Known Limitations](#known-limitations)
- [Use of Code0](#AI-Development-Experience–Code0)

---

## Overview

**SupportDesk** streamlines internal IT request tracking across three distinct roles — **Employees**, **Support Agents**, and **Administrators**:

- **Hardened Authentication:** `bcryptjs` password hashing (cost factor `12`), HS256 access (`15m`) and refresh (`7d`) JWTs issued via `httpOnly` cookies (and response headers), `authVerify` and `requireRole` middleware, and automatic cross-tab session re-sync on window focus.
- **Role-Specific Dashboards:**
  - **Employee:** Live badge counts, ticket submission modal, search/filter/pagination over personal tickets, detail view, and notes.
  - **Support Agent:** Workload metrics scoped strictly to assigned tickets, queue filtering, and guided status transitions.
  - **Administrator:** Global MongoDB `$facet` health analytics, distribution bars (status, priority, category), recent tickets, unassigned queue filtering, support assignment, status transitions, and resolution notes.
- **Strict State Machine & Audit Trail:** Enforces `Open → In Progress → Resolved → Closed` in the service layer. Every creation, assignment, note, valid status change, and **rejected transition attempt** is persisted to `ticket.history`.
- **Server-Side Filtering & Pagination:** All list endpoints support `?limit=&skip=&q=&category=&priority=&status=` (plus `?assignedTo=` for admins) with MongoDB field projections and escaped regex search.

---

## Role Capabilities

| Capability | Employee | Support | Admin |
|---|:---:|:---:|:---:|
| Public self-registration (`/register`) | ✅ | ❌ | ❌ |
| View own profile (`GET /api/users/me`) | ✅ | ✅ | ✅ |
| Create ticket (`POST /api/tickets`) | ✅ | ❌ | ❌ |
| View dashboard stats (`GET /api/tickets/stats`) | Own tickets | Assigned tickets | All tickets |
| View ticket list | Own (`/mine`) | Assigned (`/support`) | All (`/tickets`) |
| View ticket detail (`GET /api/tickets/:id`) | Own only | Assigned or created | All |
| Assign support agent (`POST /api/tickets/:id/assign`) | ❌ | ❌ | ✅ |
| Transition status (`PATCH /api/tickets/:id/status`) | ❌ | Assigned only | ✅ |
| Add resolution note (`POST /api/tickets/:id/notes`) | Own only | ❌ | ✅ |
| List users (`GET /api/users`) | ❌ | ❌ | ✅ |

---

## Architecture & Data Flows

### Request, Auth & Data Flow

```mermaid
flowchart LR
    UI["React 19 SPA (Vite + Tailwind)"] -->|"withCredentials: true"| PROXY["Vite Dev Proxy / Reverse Proxy"]
    PROXY --> API["Express 5 API (helmet, cors, cookies)"]
    API --> AUTH["authVerify (HS256 Cookie / Bearer)"]
    AUTH --> RBAC["requireRole(...)"]
    RBAC --> CTRL["Controllers"]
    CTRL --> SVC["ticketService (State Machine & $facet Stats)"]
    SVC --> DB[("MongoDB")]
```

### Login & Protected Request Sequence

```mermaid
sequenceDiagram
    participant U as Browser (React)
    participant A as Express API
    participant M as MongoDB

    U->>A: POST /api/auth/login { email, password }
    A->>M: Find user & bcrypt.compare(password, hash)
    M-->>A: User record
    A-->>U: 200 OK + Set-Cookie (accessToken, refreshToken)
    U->>A: GET /api/tickets/stats (cookie sent automatically)
    A->>A: authVerify (HS256) -> req.user
    A->>M: Aggregate tickets scoped by role
    M-->>A: Metrics & recentTickets
    A-->>U: 200 OK JSON
```

### Ticket Status State Machine

```mermaid
stateDiagram-v2
    [*] --> Open: POST /api/tickets
    Open --> InProgress: PATCH /status ("In Progress")
    InProgress: In Progress
    InProgress --> Resolved: PATCH /status ("Resolved")
    Resolved --> Closed: PATCH /status ("Closed")
    Closed --> [*]
```

> Any illegal transition (e.g. `Open → Closed` or `Closed → Open`) returns **`409 Conflict`** with `{ currentStatus, attemptedStatus, allowedTransitions }` and appends a `status_transition_rejected` entry to `ticket.history`.

---

## Project Structure

```text
SupportDesk/
├── .env.example                    # Environment variable template
├── .gitignore
├── README.md
├── backend/
│   ├── package.json                # dev, start, seed, test scripts
│   ├── server.js                   # Entrypoint: loads env, connects DB, starts HTTP server
│   ├── scripts/
│   │   └── seedAdmin.js            # Idempotent counter + admin/support/employee seed
│   ├── src/
│   │   ├── app.js                  # Express app (helmet, cors, cookie-parser, routes, errors)
│   │   ├── config/
│   │   │   └── db.js               # Mongoose connection helper
│   │   ├── controllers/
│   │   │   ├── authController.js   # register, login, logout
│   │   │   ├── ticketController.js # stats, CRUD, filters, assign, status, notes
│   │   │   └── userController.js   # getMe, listUsers
│   │   ├── middleware/
│   │   │   ├── authMiddleware.js   # HS256 JWT verification (cookie + Bearer fallback)
│   │   │   ├── errorMiddleware.js  # Centralized error handler
│   │   │   └── roleMiddleware.js   # requireRole(...roles) factory
│   │   ├── models/
│   │   │   ├── Counter.js          # Atomic sequence counter (ticketId)
│   │   │   ├── Ticket.js           # Ticket schema with notes[] & history[]
│   │   │   └── User.js             # User schema (email, passwordHash, role, name)
│   │   ├── routes/
│   │   │   ├── authRoutes.js       # /api/auth/*
│   │   │   ├── ticketRoutes.js     # /api/tickets/*
│   │   │   └── userRoutes.js       # /api/users/*
│   │   ├── services/
│   │   │   └── ticketService.js    # ID generation, filtering, $facet stats, state machine
│   │   └── utils/
│   │       └── jwt.js              # Token signing & httpOnly cookie helpers
│   └── tests/
│       ├── setup.js                # Test DB lifecycle (supportdesk_test)
│       ├── auth.test.js            # Registration, login, cookies, hashing, /users/me
│       ├── middleware.test.js      # authVerify & requireRole unit tests
│       ├── tickets.test.js         # Ticket CRUD, visibility, assign, status, notes
│       └── integration.test.js     # End-to-end lifecycle & RBAC suite
└── frontend/
    ├── index.html
    ├── package.json                # dev, build, preview scripts
    ├── vite.config.js              # React + Tailwind v4 + /api proxy
    └── src/
        ├── App.jsx                 # Role-protected routes
        ├── main.jsx                # BrowserRouter & AuthProvider bootstrap
        ├── index.css               # Tailwind v4 entry
        ├── components/
        │   ├── AuditTimeline.jsx   # Ticket history & rejected transitions timeline
        │   ├── Badge.jsx           # Status, Priority & Category badges
        │   ├── CreateTicketModal.jsx
        │   ├── DistributionBars.jsx
        │   ├── Pagination.jsx
        │   ├── StatCard.jsx
        │   ├── TicketFilters.jsx
        │   └── TicketTable.jsx
        ├── context/
        │   └── AuthContext.jsx     # Auth state + focus re-sync across tabs
        ├── layouts/
        │   └── AppLayout.jsx       # Sidebar, mobile drawer & header
        ├── pages/
        │   ├── AdminDashboard.jsx
        │   ├── AdminTicketDetail.jsx
        │   ├── AdminTickets.jsx
        │   ├── EmployeeDashboard.jsx
        │   ├── LoginPage.jsx       # Clickable seeded account auto-fill
        │   ├── NotFoundPage.jsx
        │   ├── RegisterPage.jsx
        │   ├── SupportDashboard.jsx
        │   ├── SupportTicketDetail.jsx
        │   ├── SupportTickets.jsx
        │   └── TicketDetailPage.jsx
        ├── routes/
        │   └── ProtectedRoute.jsx
        ├── services/
        │   └── api.js              # Axios client (withCredentials: true)
        └── utils/
            └── constants.js
```

---

## Quick Start

### Prerequisites

- **Node.js** `20+` (verified on Node `24.x`)
- **MongoDB** running locally on `127.0.0.1:27017` (or a MongoDB Atlas URI)

### 1. Install Dependencies

```bash
cd backend && npm install
cd ../frontend && npm install
```

### 2. Create `backend/.env`

**Windows (PowerShell):**
```powershell
@"
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://127.0.0.1:27017/supportdesk
JWT_SECRET=supportdesk-local-dev-secret-change-in-production
JWT_ACCESS_EXPIRY=15m
JWT_REFRESH_EXPIRY=7d
COOKIE_SECURE=false
COOKIE_SAME_SITE=lax
COOKIE_PATH=/
FRONTEND_URL=http://localhost:5173
"@ | Set-Content -Path "backend\.env"
```

**macOS / Linux (Bash):**
```bash
cp .env.example backend/.env
# Update MONGODB_URI and JWT_SECRET inside backend/.env
```

### 3. Seed Default Accounts (one-time, idempotent)

```bash
cd backend
npm run seed
```

### 4. Run Both Servers

Open **two terminals**:

```bash
# Terminal 1 – Backend API (http://localhost:5000)
cd backend
npm run dev
```

```bash
# Terminal 2 – Frontend App (http://localhost:5173, proxies /api to :5000)
cd frontend
npm run dev
```

Visit **http://localhost:5173** in your browser.

---

## Seeded Accounts

Running `npm run seed` initializes the `ticketId` counter and creates three default accounts (also **clickable to auto-fill** on the login page):

| Role | Email | Password |
|---|---|---|
| `admin` | `admin@supportdesk.test` | `AdminPassword123!` |
| `support` | `support@supportdesk.test` | `SupportPassword123!` |
| `employee` | `employee@supportdesk.test` | `EmployeePassword123!` |

> **Testing multiple roles at once:** Browser cookies are shared across tabs of the same window. Use an **Incognito / Private window** or separate browser profile to stay logged in as `employee`, `support`, and `admin` simultaneously.

Override default credentials via `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`, `SEED_SUPPORT_EMAIL`, `SEED_SUPPORT_PASSWORD`, `SEED_EMPLOYEE_EMAIL`, and `SEED_EMPLOYEE_PASSWORD`.

---

## API Reference

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/health` | Public | Server health check (`{ "status": "ok" }`) |
| `POST` | `/api/auth/register` | Public | Register a new `employee` account (`400` if non-`employee` role requested, `409` on duplicate email). Sets JWT cookies & headers. |
| `POST` | `/api/auth/login` | Public | Authenticate user and issue `accessToken` (`15m`) & `refreshToken` (`7d`) via cookies, headers, and body. |
| `POST` | `/api/auth/logout` | Public | Clear `accessToken` and `refreshToken` cookies (`204 No Content`). |
| `GET` | `/api/users/me` | Authenticated | Return the logged-in user profile (excludes `passwordHash`). |
| `GET` | `/api/users` | `admin` | List users (supports `?role=support\|employee\|admin`). |
| `GET` | `/api/tickets/stats` | Authenticated | MongoDB `$facet` metrics scoped by role (`admin`: all, `support`: assigned, `employee`: own). |
| `POST` | `/api/tickets` | `employee` | Create ticket with sequential `SD-XXXXXX` ID, status `Open`, `assignedTo: null`. |
| `GET` | `/api/tickets/mine` | `employee` | Paginated & filtered list of the employee's own tickets. |
| `GET` | `/api/tickets/support` | `support` | Paginated & filtered list of tickets assigned to the support agent. |
| `GET` | `/api/tickets` | `admin`, `support` | Paginated & filtered list (admins see all + `?assignedTo=`; support sees assigned). |
| `GET` | `/api/tickets/:id` | Owner / Assigned / `admin` | Full ticket details with populated `notes` and `history`. |
| `PATCH` | `/api/tickets/:id/status` | `admin`, Assigned `support` | Enforce state machine transition; returns `409` and logs rejected attempts. |
| `POST` | `/api/tickets/:id/assign` | `admin` | Assign ticket to a user with role `support`. |
| `POST` | `/api/tickets/:id/notes` | Owner / `admin` | Add a resolution note (stored in both `notes[]` and `history[]`). |

### List Query Parameters

Supported on `/api/tickets`, `/api/tickets/mine`, and `/api/tickets/support`:

| Param | Example | Notes |
|---|---|---|
| `limit` | `10` | Results per page (default `20`, max `100`) |
| `skip` | `0` | Offset for pagination (or pass `page=1`) |
| `q` | `VPN` | Case-insensitive regex search over `ticketId`, `title`, and `description` |
| `category` | `Network` | `Hardware` \| `Software` \| `Network` \| `Email` \| `Other` |
| `priority` | `Critical` | `Low` \| `Medium` \| `High` \| `Critical` |
| `status` | `Open` | `Open` \| `In Progress` \| `Resolved` \| `Closed` |
| `assignedTo` | `unassigned` | Admin only on `GET /api/tickets`: user ObjectId or `unassigned` |

---

## Database & Viewing Data

The application stores data in three MongoDB collections inside the **`supportdesk`** database:

| Collection | Purpose |
|---|---|
| `users` | User accounts (`email`, `passwordHash`, `role`, `name`, timestamps) |
| `tickets` | Tickets (`ticketId`, fields, `assignedTo`, `createdBy`, embedded `notes[]` and `history[]`) |
| `counters` | Atomic sequence counter generating `SD-000001`, `SD-000002`, … |

### Inspect with MongoDB Compass (GUI)
1. Open **MongoDB Compass**.
2. Connect using:
   ```text
   mongodb://127.0.0.1:27017/supportdesk
   ```
3. Expand **`supportdesk`** in the left sidebar to browse `users`, `tickets`, and `counters`.

### Quick Check via PowerShell (from `backend/`)
```powershell
node -e "require('dotenv').config(); const m=require('mongoose'); (async()=>{ await m.connect(process.env.MONGODB_URI); console.log('Users:', await m.connection.db.collection('users').find({},{projection:{passwordHash:0}}).toArray()); console.log('Tickets:', await m.connection.db.collection('tickets').find({}).toArray()); await m.disconnect(); })()"
```

---

## Environment Variables

| Variable | Default / Example | Description |
|---|---|---|
| `PORT` | `5000` | Backend HTTP port |
| `NODE_ENV` | `development` | `development`, `test`, or `production` |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/supportdesk` | MongoDB connection URI |
| `JWT_SECRET` | *(required)* | Secret key for signing HS256 access tokens |
| `JWT_REFRESH_SECRET` | *(defaults to `JWT_SECRET`)* | Optional separate secret for refresh tokens |
| `JWT_ACCESS_EXPIRY` | `15m` | Access token expiration |
| `JWT_REFRESH_EXPIRY` | `7d` | Refresh token expiration |
| `COOKIE_SECURE` | `false` | Set `true` behind HTTPS in production |
| `COOKIE_SAME_SITE` | `lax` | Use `none` for cross-domain HTTPS deployments |
| `COOKIE_PATH` | `/` | Cookie path scope |
| `FRONTEND_URL` | `http://localhost:5173` | Allowed CORS origin (credentials enabled) |
| `VITE_API_URL` | `http://localhost:5000` | Backend URL for Vite dev proxy / production build |
| `TEST_MONGODB_URI` | `mongodb://127.0.0.1:27017/supportdesk_test` | Isolated DB used and dropped by Jest |

---

## Testing

```bash
cd backend
npm test
```

Runs **4 Jest + Supertest suites (40 tests)**:
- `tests/middleware.test.js` — `authVerify` & `requireRole` unit tests
- `tests/auth.test.js` — registration, cost-12 bcrypt hashing, login, logout, cookies, headers, `/api/users/me`
- `tests/tickets.test.js` — CRUD, sequential IDs, ownership rules, assignment, status state machine, notes
- `tests/integration.test.js` — full end-to-end lifecycle (`register → login → create → filter → stats → assign → rejected 409 transition → valid transitions → note → audit trail`) and RBAC failures

> **Note:** `npm test` runs Jest with `node --experimental-vm-modules` because the MongoDB Node.js driver bundled with Mongoose 9 uses dynamic `import('os')` during connection handshake metadata setup.

---

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| **`Request failed with status code 502`** | Backend is not running on port `5000` or `backend/.env` is missing | Create `backend/.env`, verify MongoDB is running, and run `cd backend && npm run dev` |
| **`Failed running 'server.js'. Waiting for file changes...`** | Port `5000` is already in use by another terminal/process | Stop the existing backend process (`Ctrl+C`) or change `PORT` in `backend/.env` |
| **`Forbidden – insufficient role`** on Create Ticket | Browser `accessToken` cookie was overwritten by logging in as `admin`/`support` in another tab | Refresh the tab (auto re-syncs session) or sign in as an `employee` in a separate Incognito window |
| **MongoDB connection failed** | Local MongoDB service is stopped | Start the `MongoDB` Windows service (`Start-Service MongoDB`) or check `MONGODB_URI` |

---

## Deployment Notes

### Backend
- Set `NODE_ENV=production`, strong random `JWT_SECRET` / `JWT_REFRESH_SECRET`, production `MONGODB_URI` (e.g. MongoDB Atlas), and exact `FRONTEND_URL`.
- Set `COOKIE_SECURE=true` behind HTTPS (and `COOKIE_SAME_SITE=none` if the SPA and API live on different domains).
- Run `npm run seed` once to initialize the counter and bootstrap the admin account, then launch with `npm start`.

### Frontend
- Set `VITE_API_URL` to your deployed backend URL (e.g. `https://api.supportdesk.example.com`).
- Build the static bundle:
  ```bash
  cd frontend
  npm run build
  ```
- Deploy `frontend/dist` to Vercel, Netlify, Cloudflare Pages, or Nginx with SPA fallback rewriting unknown paths to `index.html`.

---

## Known Limitations

- **Single shared cookie session per browser:** Because auth tokens are stored in `httpOnly` cookies, logging into multiple roles in different tabs of the same browser overwrites the active session. Use an Incognito/Private window or separate browser profile to test multiple roles simultaneously.
- **No automatic token-refresh endpoint yet:** A `refreshToken` cookie (`7d`) is issued on login/registration, but silent access-token renewal (`POST /api/auth/refresh`) is not wired yet; users sign in again after the `15m` access token expires.
- **Support agents cannot add notes:** By design, `POST /api/tickets/:id/notes` is restricted to the ticket owner (`employee`) and `admin`.
- **No file attachments, email notifications, or real-time push:** Tickets are text-only and dashboards refresh on load/action/focus rather than via WebSockets.
- **No admin UI for creating users or editing profiles:** Additional `support` or `admin` accounts are created via `npm run seed` or directly in MongoDB (public `/register` creates `employee` accounts only).
- **Jest experimental flag required with Mongoose 9:** `npm test` passes `--experimental-vm-modules` to support the MongoDB driver's dynamic `import('os')` handshake.


---

## AI Development Experience – Code0

Code0 was used as an AI-assisted development tool during the planning and technical review stages of SupportDesk. It helped analyze the project requirements, explore a suitable MERN application structure, and identify important design considerations before implementation.

Code0 suggestions were treated as recommendations, not automatically accepted changes. The proposed architecture, access rules, ticket workflows, and testing considerations were reviewed against the project requirements before being used as development guidance.

AI assistance supported the development process; it did not replace understanding, code review, or testing. Implementation decisions and final verification remain the developer's responsibility. Other development tools may also have been used during implementation, so the activities below describe the specific planning and review work attributed to Code0.

## Specific Tasks Performed Using Code0

The following are the specific Code0-assisted activities carried out during project planning and technical review:

| No. | Task | How Code0 Was Used | Developer Review |
|---|---|---|---|
| 1 | Repository and Requirement Analysis | Asked Code0 to inspect the initial repository and analyze the SupportDesk requirements before making file changes. | Reviewed the analysis and confirmed the project scope and initial repository state. |
| 2 | MERN Architecture and Folder Structure | Used Code0 to propose a modular frontend/backend structure and identify the main application layers. | Reviewed the proposed structure against the intended React, Express, and MongoDB stack. |
| 3 | Role-Based Access Planning | Used Code0 to review the Employee, Support Agent, and Admin roles, including registration and account-provisioning rules. | Refined the access requirements: public registration is for employees, while privileged accounts must be provisioned securely. |
| 4 | Ticket Workflow and Data Design | Used Code0 to examine ticket identifiers, ownership and assignment checks, status transitions, and ticket activity history. | Reviewed the recommendations to ensure ticket access and status changes follow the intended workflow. |
| 5 | Testing and Delivery Planning | Used Code0 to identify testing considerations and organize the work into a practical MVP plan for the assessment timeline. | Used the suggestions as a planning checklist and evaluated the application during development and testing. |

**How the AI suggestions were evaluated:** Suggestions were reviewed for relevance to the project requirements and security expectations. They were not treated as proof that a feature worked. Actual behavior was checked through source-code review and application testing.

**Note:** This section records Code0's role in planning and technical review. It does not claim that Code0 independently implemented every listed feature or that every suggestion was accepted unchanged.

---

## Release Tags

- **`v0.1-mvp`** — Phase 2: Authentication, JWT cookies, RBAC, Ticket CRUD, status/assignment/notes, unit tests
- **`v1.0-mvp`** — Phase 3: Employee/Support/Admin dashboards, `$facet` aggregation stats, filtering/pagination, integration tests, documentation
