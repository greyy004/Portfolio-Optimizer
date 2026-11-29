# SecLuva — Portfolio Optimization Engine

A web app with simple per-user accounts that computes and visualizes the efficient frontier for a basket of assets using hand-implemented Modern Portfolio Theory (Markowitz mean-variance optimization), letting a signed-in user save and revisit named scenarios across sessions. See [`plan.md`](./plan.md) for the full academic planning document (problem statement, requirements, roadmap).

## Technology Stack

- **Frontend:** React + Vite, React Router, Axios, Recharts
- **Backend:** Node.js + Express, `pg` (node-postgres), `bcrypt`, `express-session` + `connect-pg-simple`, Helmet, CORS, Morgan
- **Database:** PostgreSQL
- **Testing:** Jest + Supertest (server)

No ORM, no second language/runtime — the optimization engine is hand-written JavaScript inside the Express app (`server/src/optimizer/`), per the program's own-implementation requirement. Accounts are plain email/password + server-side sessions — no OAuth, no third-party auth service (see `plan.md` FR-09/FR-13).

## Architecture

```
React client  →  Express API (session auth)  →  Optimizer module (hand-written)  →  PostgreSQL
```

The frontend only talks to the Express API; the API owns all database access, including `Users` and per-user `Scenarios`.

## Folder Structure

```
.
├── client/            React + Vite frontend
│   └── src/
│       ├── pages/      Route-level pages
│       ├── components/ Reusable UI components
│       └── services/   API client (axios instance)
├── server/             Express backend
│   └── src/
│       ├── config/      DB connection
│       ├── middleware/  Auth/session guard (not yet implemented)
│       ├── controllers/ Request handlers, incl. auth + scenarios (not yet implemented)
│       ├── routes/      Route definitions
│       ├── optimizer/   Hand-written optimization engine (not yet implemented)
│       └── tests/       Jest + Supertest tests
└── plan.md             Full academic planning document
```

## Prerequisites

- Node.js 18+
- npm
- A running PostgreSQL instance

## Installation

```bash
npm install --prefix server
npm install --prefix client
```

## Environment Variables

Copy each `.env.example` to `.env` and fill in real values. Never commit `.env` files.

**`server/.env`**
```
PORT=4000
DATABASE_URL=postgres://user:password@localhost:5432/secluva
```

**`client/.env`**
```
VITE_API_BASE_URL=http://localhost:4000
```

## Database Setup

Create a local PostgreSQL database and point `DATABASE_URL` at it:

```bash
createdb secluva
```

No schema exists yet — the domain model (User/Asset/PriceSeries/Scenario/FrontierPoint) is Phase 3 work per `plan.md`.

## Development Commands

Run both services together from the project root:

```bash
npm install          # installs root-level tooling (concurrently)
npm run dev
```

Or run each independently:

```bash
# Server
npm run dev --prefix server

# Client
npm run dev --prefix client
```

### Windows PowerShell

The commands above work as-is in PowerShell. If you prefer running them from inside each folder:

```powershell
cd server
npm run dev
```

```powershell
cd client
npm run dev
```

## Testing

```bash
npm run test:server
```

## Linting

```bash
npm run lint:client
```

## API Health Checks

| Endpoint | Purpose |
|---|---|
| `GET /api/health` | Liveness only, no DB round-trip |
| `GET /api/health/db` | Liveness + a real `SELECT 1` against PostgreSQL |
