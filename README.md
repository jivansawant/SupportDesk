# SupportDesk

SupportDesk is a full-stack internal IT ticketing and incident management application built with **Node.js, Express 5, MongoDB (Mongoose 9), React 19, Vite, and Tailwind CSS v4**. It provides role-based workflows for **employees**, **support agents**, and **administrators**, secured by `bcrypt` password hashing and `httpOnly` HS256 JWT cookies.

---

## Features

- **Authentication & Authorization**: `bcrypt` (cost 12) password hashing, HS256 access (`15m`) and refresh (`7d`) JWTs issued via `httpOnly` cookies and response headers, `authVerify` and `requireRole` middleware.
- **Role-Based Dashboards**:
  - **Employee (`EmployeeDashboard`)**: Badge counts (`total`, `open`, `inProgress`, `resolved`, `closed`, `critical`), ticket creation modal, search/filter/pagination, ticket detail view, and notes.
  - **Support (`SupportDashboard`, `SupportTickets`, `SupportTicketDetail`)**: Workload aggregation scoped to assigned tickets, queue filtering/pagination, and guided status transitions.
  - **Admin (`AdminDashboard`, `AdminTickets`, `AdminTicketDetail`)**: Global MongoDB `$facet` aggregation metrics, distribution charts, recent tickets, full ticket filtering (including unassigned), support assignment, status transitions, and resolution notes.
- **Service-Layer State Machine**: Strict enforcement of `Open → In Progress → Resolved → Closed`. Both valid transitions (`status_change`) and rejected attempts (`status_transition_rejected`) are persisted to the ticket audit history.
- **Pagination & Filtering**: All list endpoints accept `?limit=N&skip=S&q=...&category=...&priority=...&status=...` (plus `?assignedTo=` for admins) with MongoDB projection and safe regex escaping.
- **Test Suite**: Jest + Supertest unit and end-to-end integration tests covering auth, RBAC, CRUD, filtering, pagination, aggregation stats, state machine enforcement, and audit history.

---

## Project Structure

```text
SupportDesk/
├── .env.example
├── .gitignore
├── README.md
├── backend/
│   ├── package.json
│   ├── server.js
│   ├── scripts/
│   │   └── seedAdmin.js          # Idempotent counter + admin/support/employee seed
│   ├── src/
│   │   ├── app.js                # Express app (helmet, cors, cookies, routes, errors)
│   │   ├── config/
│   │   │   └── db.js             # MongoDB connection
│   │   ├── controllers/
│   │   │   ├── authController.js
│   │   │   ├── ticketController.js
│   │   │   └── userController.js
│   │   ├── middleware/
│   │   │   ├── authMiddleware.js
│   │   │   ├── errorMiddleware.js
│   │   │   └── roleMiddleware.js
│   │   ├── models/
│   │   │   ├── Counter.js
│   │   │   ├── Ticket.js
│   │   │   └── User.js
│   │   ├── routes/
│   │   │   ├── authRoutes.js
│   │   │   ├── ticketRoutes.js
│   │   │   └── userRoutes.js
│   │   ├── services/
│   │   │   └── ticketService.js  # Ticket IDs, filters, stats aggregation, state machine
│   │   └── utils/
│   │       └── jwt.js            # Token signing & cookie helpers
│   └── tests/
│       ├── setup.js
│       ├── auth.test.js
│       ├── middleware.test.js
│       ├── tickets.test.js
│       └── integration.test.js
└── frontend/
    ├── index.html
    ├── package.json
    ├── vite.config.js
    └── src/
        ├── App.jsx
        ├── main.jsx
        ├── index.css
        ├── components/
        │   ├── AuditTimeline.jsx
        │   ├── Badge.jsx
        │   ├── CreateTicketModal.jsx
        │   ├── DistributionBars.jsx
        │   ├── Pagination.jsx
        │   ├── StatCard.jsx
        │   ├── TicketFilters.jsx
        │   └── TicketTable.jsx
        ├── context/
        │   └── AuthContext.jsx
        ├── layouts/
        │   └── AppLayout.jsx
        ├── pages/
        │   ├── AdminDashboard.jsx
        │   ├── AdminTicketDetail.jsx
        │   ├── AdminTickets.jsx
        │   ├── EmployeeDashboard.jsx
        │   ├── LoginPage.jsx
        │   ├── NotFoundPage.jsx
        │   ├── RegisterPage.jsx
        │   ├── SupportDashboard.jsx
        │   ├── SupportTicketDetail.jsx
        │   ├── SupportTickets.jsx
        │   └── TicketDetailPage.jsx
        ├── routes/
        │   └── ProtectedRoute.jsx
        ├── services/
        │   └── api.js
        └── utils/
            └── constants.js
```

---

## Architecture & Data Flows

### Request & Auth Flow

```mermaid
flowchart LR
    UI["React SPA (Vite)"] -->|"withCredentials: true"| API["Express 5 API"]
    API --> AUTH["authVerify (HS256 Cookie / Bearer)"]
    AUTH --> RBAC["requireRole(...)"]
    RBAC --> CTRL["Controllers"]
    CTRL --> SVC["ticketService (State Machine & Aggregation)"]
    SVC --> DB[("MongoDB")]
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

Illegal transitions return `409 Conflict` with `{ currentStatus, attemptedStatus, allowedTransitions }` and are appended to `ticket.history` as `status_transition_rejected`.

---

## API Reference

| Method | Endpoint | Auth / Role | Description |
|---|---|---|---|
| `GET` | `/health` | Public | Health check (`{ status: "ok" }`) |
| `POST` | `/api/auth/register` | Public | Register a new `employee` account (rejects non-`employee` role with `400`). Sets JWT cookies & headers. |
| `POST` | `/api/auth/login` | Public | Authenticate user, issue access & refresh JWTs in cookies, headers, and body. |
| `POST` | `/api/auth/logout` | Public | Clear `accessToken` and `refreshToken` cookies (`204`). |
| `GET` | `/api/users/me` | Authenticated | Return authenticated user profile (excludes `passwordHash`). |
| `GET` | `/api/users` | `admin` | List users (supports `?role=support\|employee\|admin`). |
| `GET` | `/api/tickets/stats` | Authenticated | MongoDB `$facet` aggregation stats scoped by role (`admin`: all, `support`: assigned, `employee`: own). |
| `POST` | `/api/tickets` | `employee` | Create ticket with sequential `SD-XXXXXX` ID, status `Open`, `assignedTo: null`. |
| `GET` | `/api/tickets/mine` | `employee` | Paginated & filtered list of the employee's own tickets. |
| `GET` | `/api/tickets/support` | `support` | Paginated & filtered list of tickets assigned to the support user. |
| `GET` | `/api/tickets` | `admin`, `support` | Paginated & filtered ticket list (admins see all + `?assignedTo=`; support sees assigned). |
| `GET` | `/api/tickets/:id` | Owner / Assigned / `admin` | Fetch ticket details including populated `notes` and `history`. |
| `PATCH` | `/api/tickets/:id/status` | `admin`, Assigned `support` | Transition ticket status via state machine. Rejects invalid transitions with `409` and logs attempt. |
| `POST` | `/api/tickets/:id/assign` | `admin` | Assign ticket to a user with role `support`. |
| `POST` | `/api/tickets/:id/notes` | Owner / `admin` | Add a resolution note (persisted in both `notes` and `history`). |

### List Query Parameters

All list endpoints (`/api/tickets`, `/api/tickets/mine`, `/api/tickets/support`) accept:

- `limit` (default `20`, max `100`) and `skip` (default `0`, or `page`)
- `q` (case-insensitive search across `ticketId`, `title`, and `description`)
- `category` (`Hardware` | `Software` | `Network` | `Email` | `Other`)
- `priority` (`Low` | `Medium` | `High` | `Critical`)
- `status` (`Open` | `In Progress` | `Resolved` | `Closed`)
- `assignedTo` (admin only on `GET /api/tickets`: user ObjectId or `unassigned`)

---

## Environment Variables

Copy `.env.example` to `backend/.env` (and configure `VITE_API_URL` for non-proxied frontend builds):

| Variable | Example | Description |
|---|---|---|
| `PORT` | `5000` | Backend HTTP port |
| `NODE_ENV` | `development` | `development`, `test`, or `production` |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/supportdesk` | MongoDB connection string |
| `JWT_SECRET` | `<long-random-secret>` | HS256 signing secret for access tokens |
| `JWT_REFRESH_SECRET` | `<long-random-secret>` | Optional separate secret for refresh tokens (defaults to `JWT_SECRET`) |
| `JWT_ACCESS_EXPIRY` | `15m` | Access token lifetime |
| `JWT_REFRESH_EXPIRY` | `7d` | Refresh token lifetime |
| `COOKIE_SECURE` | `false` | Set to `true` behind HTTPS in production |
| `COOKIE_SAME_SITE` | `lax` | Cookie `SameSite` policy (`none` if cross-origin HTTPS) |
| `COOKIE_PATH` | `/` | Cookie path scope |
| `FRONTEND_URL` | `http://localhost:5173` | Allowed CORS origin with credentials |
| `VITE_API_URL` | `http://localhost:5000` | Backend API base URL for Vite proxy / production builds |

---

## Getting Started

### 1. Prerequisites

- **Node.js** 20+ (tested on Node 24)
- **MongoDB** running locally (`127.0.0.1:27017`) or MongoDB Atlas

### 2. Install & Configure

```bash
# Backend
cd backend
npm install

# Frontend
cd ../frontend
npm install
```

Create `backend/.env` from `.env.example` and set `MONGODB_URI` and a strong `JWT_SECRET`.

### 3. Seed Default Accounts

```bash
cd backend
npm run seed
```

Idempotently initializes the `ticketId` counter and seeds:

| Role | Email | Password |
|---|---|---|
| `admin` | `admin@supportdesk.test` | `AdminPassword123!` |
| `support` | `support@supportdesk.test` | `SupportPassword123!` |
| `employee` | `employee@supportdesk.test` | `EmployeePassword123!` |

Override credentials via `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`, `SEED_SUPPORT_EMAIL`, `SEED_SUPPORT_PASSWORD`, `SEED_EMPLOYEE_EMAIL`, and `SEED_EMPLOYEE_PASSWORD`.

### 4. Run in Development

Start both servers in separate terminals:

```bash
# Terminal 1 – Backend (http://localhost:5000)
cd backend
npm run dev

# Terminal 2 – Frontend (http://localhost:5173, proxies /api to backend)
cd frontend
npm run dev
```

### 5. Run Tests

Requires a reachable MongoDB instance (defaults to `mongodb://127.0.0.1:27017/supportdesk_test`, configurable via `TEST_MONGODB_URI`):

```bash
cd backend
npm test
```

> **Note:** `npm test` invokes Jest with `node --experimental-vm-modules` because the MongoDB Node.js driver bundled with Mongoose 9 uses dynamic `import('os')` during connection handshake metadata setup.

---

## Deployment Notes

1. **Backend**:
   - Set `NODE_ENV=production`, a strong `JWT_SECRET` (and `JWT_REFRESH_SECRET`), your production `MONGODB_URI` (Atlas recommended), and `FRONTEND_URL` to the exact SPA origin.
   - Behind HTTPS, set `COOKIE_SECURE=true`. If frontend and backend are on different domains, set `COOKIE_SAME_SITE=none` with HTTPS enabled.
   - Run `npm run seed` once against the target database to bootstrap the counter and admin account, then start with `npm start`.
2. **Frontend**:
   - Set `VITE_API_URL` to the deployed backend origin (e.g. `https://api.supportdesk.example.com`).
   - Run `npm run build` in `frontend/` and serve `frontend/dist` via any static host (Vercel, Netlify, Cloudflare Pages, Nginx) with SPA fallback rewriting all routes to `index.html`.
