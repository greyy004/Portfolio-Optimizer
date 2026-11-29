# SecLuva — Hand-Built Portfolio Optimization Engine

A web application — React frontend, Node/Express API, PostgreSQL database, with simple per-user accounts — that computes and visualizes the **efficient frontier** for a user-selected basket of assets using Modern Portfolio Theory (Markowitz mean-variance optimization), and recommends a specific allocation for a stated risk tolerance. A signed-in user can save named scenarios and revisit them in a later session. The optimization math is implemented from first principles, not called from a finance/optimization library.

> **Engineering plan — Phase 1 & 2, with an architecture preview.** Mirrors the structure used for the earlier municipal-infrastructure-dedup concept that also carried the SecLuva name: problem discovery, requirements, MVP scope, roadmap, and a lightweight architecture preview. Phase 3 (domain modeling) is the next piece of work.

**Project context:** academic capstone · **Timeline:** 16 weeks (one semester) · **Budget:** zero / near-zero · **Stack:** PostgreSQL · Express · React · Node, modular monolith

Status tags used throughout: **[Confirmed]** · **[Recommended]** · **[Assumption]** · **[Open question]** · **[Future]**

---

## Contents

- [Phase 1 — Problem Discovery & Requirements](#phase-1--problem-discovery--requirements-analysis)
- [Phase 2 — Scope & Project Initiation](#phase-2--scope-definition--project-initiation)
- [Architecture Preview](#architecture-preview)
- [Recommended Next Task](#recommended-next-task)

---

## Phase 1 — Problem Discovery & Requirements Analysis

### 1.1 Problem Statement

Individual investors building a multi-asset portfolio typically allocate capital by guesswork, equal-weighting, or gut feel, with no principled way to balance expected return against risk — both an asset's own volatility and how it co-moves with everything else in the portfolio. Modern Portfolio Theory gives a rigorous answer (the efficient frontier: for any target return, the allocation that minimizes risk), but using it requires computing a covariance matrix and solving a constrained optimization problem — out of reach without a Bloomberg terminal, a Python quant stack, or trusting an opaque robo-advisor.

SecLuva's job is narrow: given a basket of assets and historical prices, compute the efficient frontier and a recommended allocation, with every step of the math implemented from scratch and visible — not hidden behind a library call.

### 1.2 Current Workflow and Its Limitations

- **No optimization at all.** Most retail trading apps show balances and charts but offer no allocation guidance.
- **Opaque robo-advisors.** Where optimization exists, it's a black box — no visibility into the method, its assumptions, or its sensitivity to inputs.
- **DIY spreadsheet math doesn't scale.** Mean-variance optimization by hand in Excel breaks down past a handful of assets and is error-prone.
- **Professional tools are inaccessible.** Bloomberg/FactSet/commercial quant platforms are priced and designed for institutions, not an individual or a student trying to learn the method.

### 1.3 Proposed Workflow with SecLuva

1. User selects a basket of 2+ assets from a bundled historical dataset and a lookback window (e.g. 1/3/5 years).
2. SecLuva computes each asset's expected return and the full covariance matrix from historical daily prices.
3. SecLuva solves the mean-variance optimization problem across a sweep of target returns to trace the efficient frontier, and separately computes the maximum-Sharpe-ratio ("tangency") portfolio given a risk-free rate.
4. User specifies a risk tolerance (or picks a point on the frontier directly); SecLuva returns the corresponding allocation (weights summing to 100%, long-only).
5. Results are visualized: the frontier curve, each individual asset plotted by its own risk/return, and the recommended portfolio's position on the curve.
6. User can create and compare multiple scenarios (different baskets or lookback windows) in the same session.

### 1.4 Stakeholders & User Roles

Single-role tool for MVP — every user only ever sees their own data; deliberately no multi-tenant/permissions/review-queue system (the direct lesson from the earlier municipal-dedup concept, where that kind of complexity outgrew a one-semester build). Basic email/password accounts exist solely so a user's own scenarios survive a logout — not to introduce roles, org structure, or admin/shared views.

| Role | Who | Primary needs |
|---|---|---|
| **Investor/user** | Anyone exploring portfolio allocation, signed in or not | Pick assets, see the efficient frontier, get a recommended allocation, understand *why* |
| **Registered user** | A signed-in investor/user with an account | Log in, save named scenarios, and compare them across sessions |

### 1.5 Functional Requirements

| ID | Requirement | Status |
|---|---|---|
| FR-01 | User selects 2+ assets from a bundled historical dataset and a lookback window | **[Confirmed]** MVP |
| FR-02 | System computes annualized expected return and the covariance matrix per asset from historical prices | **[Confirmed]** MVP |
| FR-03 | System computes the efficient frontier via hand-implemented constrained mean-variance optimization | **[Confirmed]** MVP — program requirement |
| FR-04 | System computes the maximum-Sharpe-ratio (tangency) portfolio given a risk-free rate input | **[Confirmed]** MVP |
| FR-05 | System returns a recommended allocation for a user-specified target return/risk, interpolated along the frontier | **[Confirmed]** MVP |
| FR-06 | User views an interactive chart: frontier curve, individual assets, recommended portfolio point | **[Confirmed]** MVP |
| FR-07 | User compares 2+ scenarios (different baskets or lookback windows) side by side | **[Recommended]** MVP |
| FR-08 | System validates inputs (minimum asset count, sane lookback, degenerate-input handling) | **[Confirmed]** MVP |
| FR-09 | User accounts (register/log in/log out) with saved/named scenarios persisted across sessions | **[Confirmed]** MVP — promoted from Future; supervisor requires a fully functional application, not a bare optimizer module |
| FR-10 | Live/updating price data via an external market-data API instead of a bundled static dataset | **[Future]** |
| FR-11 | Short-selling / leverage (negative or >100%-sum weights) | **[Future]** |
| FR-12 | Multi-period rebalancing simulation (a natural bridge to the backtester idea, if ever revisited) | **[Future]** |
| FR-13 | Guest (unauthenticated) users can still compute an ad-hoc frontier; signing in is only required to save/name/revisit a scenario | **[Recommended]** MVP — keeps the core demo frictionless; confirm with supervisor whether login should instead be mandatory app-wide |

### 1.6 Non-Functional Requirements

| Category | Requirement | Status |
|---|---|---|
| Correctness | Optimizer output matches a known textbook reference case (2–3 assets, published closed-form frontier) within numerical tolerance | **[Recommended target]** |
| Performance | Full frontier (≈20–50 points) computes in <2s for a basket of up to ~15 assets | **[Recommended]** |
| Numerical stability | Covariance matrix handling degrades gracefully on near-singular/highly-correlated inputs rather than crashing | **[Confirmed]** |
| Usability | A non-finance-expert gets a result in a few clicks, no unexplained jargon | **[Recommended]** |
| Maintainability | Optimization engine is an isolated, independently testable module, decoupled from the web/API layer | **[Confirmed]** |
| Availability | Single-instance deployment; no HA/SLA needed for an academic MVP | **[Assumption]** |
| Security | Passwords salted + hashed (bcrypt) and never logged; session cookies `httpOnly`/`secure`; a user can only read, save, or delete their own scenarios | **[Confirmed]** |

### 1.7 Business Rules & Constraints

- A **Portfolio Scenario** is defined by an asset basket + a lookback window, and derives an efficient frontier + recommended allocation. Scenarios are the unit of comparison (FR-07).
- A saved Scenario belongs to exactly one User (`user_id` foreign key). Guest computation (FR-13) is allowed ad-hoc but is never persisted — a Scenario row is only written when a signed-in user explicitly saves it.
- **Long-only, no leverage for MVP:** all weights ≥ 0 and sum to 1. This keeps the optimization a standard quadratic program with simple bound + equality constraints, rather than needing to handle unbounded short positions.
- **Program requirement** (same department rule as the prior project): core algorithmic modules — return/covariance estimation, the optimization solver that traces the efficient frontier, and the Sharpe-ratio tangency calculation — must be the student's own implementation rather than a predefined finance/optimization library (no `cvxpy`, no `PyPortfolioOpt`-equivalent, no black-box QP solver). This does not apply to general infrastructure (web framework, DB driver, a charting library used purely to *render* the already-computed frontier) — see §1.9 for where exactly the line sits on basic linear algebra primitives.
- Historical price data is static and bundled for MVP — no live market-data dependency (§1.8).

### 1.8 Assumptions to Validate

- A bundled static dataset (daily closing prices for ~15–20 diversified large-cap stocks/ETFs over 5–10 years, sourced once and checked into the repo) is sufficient for MVP demo purposes.
- Long-only, no-leverage portfolios are an acceptable simplification — matches how most retail investors actually invest.
- A risk-free rate is a fixed/configurable input, not fetched live, for Sharpe ratio calculations.
- Daily returns, annualized via the standard √252 scaling convention, are acceptable for MVP (vs. monthly/weekly resampling).

### 1.9 Open Questions

- **How far down does "own implementation" reach?** Hand-writing the covariance/return math and the constrained optimization solver is squarely in scope (it's the project's actual contribution, same reasoning that required Haversine to be hand-written over a geospatial library in the prior project). But does it also require hand-writing basic matrix primitives (multiply, transpose, solve), or is a minimal linear-algebra utility closer to "infrastructure"? **[Recommended]** treat basic matrix ops as in-scope-to-hand-write too, since they're integral to the optimizer itself — but this needs instructor confirmation before Phase 3 locks.
- **Which numerical method solves the constrained QP?** The unconstrained Markowitz solution has a closed form, but the long-only constraint turns it into a proper quadratic program without one. Candidates: projected gradient descent (simplest to implement and explain), an active-set method, or the classic critical-line algorithm (more faithful to the original Markowitz paper, more complex to implement). This is the single biggest technical risk in the whole project and deserves an early spike — see Phase 2 risks.
- Which specific assets/universe to bundle, and where to source historical data once, to avoid any live API dependency?
- Does the capstone defense expect finance-domain rigor beyond a clean textbook MVP (e.g. transaction costs, tax drag), or is textbook-level sufficient?
- Should guest/unauthenticated computation remain allowed (FR-13, **[Recommended]**), or does your supervisor expect login to be mandatory app-wide so every session exercises the account system? Confirm before Week 8.

---

## Phase 2 — Scope Definition & Project Initiation

### 2.1 Objectives & Success Criteria

| Objective | Measurable success criterion |
|---|---|
| Working end-to-end optimization demo | User picks assets + lookback → sees the efficient frontier + a recommended allocation, live or recorded |
| Hand-written optimizer is defensible | Matches a known textbook reference case within numerical tolerance, documented even if not exact |
| Delivered within the academic timeline | 16-week milestone roadmap (§2.7) met with documented scope trims where needed |

### 2.2 MVP Scope vs. Out of Scope

| In scope (MVP) | Out of scope (deferred) |
|---|---|
| Asset basket + lookback selection | Live market-data feed |
| Return + covariance computation (hand-written) | Short-selling / leverage |
| Hand-written constrained QP solver → efficient frontier | Multi-period rebalancing / backtesting |
| Tangency portfolio + Sharpe ratio | Transaction costs, taxes, fees modeling |
| Frontier visualization | Mobile app |
| Scenario comparison (2+) | OAuth/social login, password-reset-via-email flow, MFA |
| User accounts (register/login/logout) + persisted named scenarios | |

### 2.3 User Stories & Acceptance Criteria

| ID | Story | Acceptance criteria | Pri. |
|---|---|---|---|
| US-01 | As a user, I select assets + a lookback window | System returns computed per-asset return + the covariance matrix | P0 |
| US-02 | As a user, I see the efficient frontier chart | Curve + individual assets plotted correctly, matches computed data | P0 |
| US-03 | As a user, I specify a risk tolerance | System returns a specific recommended allocation on the frontier | P0 |
| US-04 | As a user, I see the max-Sharpe portfolio | Highlighted on the chart given a risk-free rate input | P0 |
| US-05 | As a user, I compare 2+ scenarios | Scenarios shown side by side, both frontiers visible | P1 |
| US-06 | As a user, I register and log in/out | Credentials validated server-side, password never stored or returned in plaintext, session persists across page reloads | P0 |
| US-07 | As a signed-in user, I save a named scenario and find it again later | Scenario appears under "My Scenarios" after logging out and back in, visible only to my account | P0 |

### 2.4 Risks & Mitigations

| Risk | Likelihood / Impact | Mitigation |
|---|---|---|
| Hand-written QP solver doesn't converge or is numerically unstable | Med / High | Start from the unconstrained closed-form solution as a sanity check; layer in the long-only constraint via projected gradient descent (simpler than a general active-set solver); validate against a textbook example early, before building UI on top |
| Covariance matrix is singular/ill-conditioned (highly correlated bundled assets) | Med / Med | Choose a deliberately diversified bundled universe (different sectors); add small ridge regularization if needed, documented as a known, standard technique |
| 16-week timeline insufficient | High / High | MVP trimmed per §2.2; leverage/backtesting/live-data explicitly deferred to future work in the written report |
| No trusted ground truth to validate against | Med / Med | Use a small, well-known textbook example with a published closed-form frontier as the validation fixture |
| Accounts/persistence inside a fixed 16-week timeline eats into the QP-solver risk buffer | Med / Med | Keep auth deliberately minimal — email+password only, no OAuth, no password-reset-email flow, no roles; build it in Week 8 alongside the API layer with well-trodden libraries (`bcrypt`, `express-session`) rather than treating it as new research |

### 2.5 Dependencies & Technical Uncertainties

- Choice of QP-solving method (projected gradient vs. active-set vs. critical-line algorithm) needs a short early spike before Phase 6 is finalized — this is the project's equivalent of the prior project's TF-IDF-vs-Jaccard spike.
- Source and exact format of the bundled historical dataset needs to be locked early — every downstream computation depends on it.
- Session storage approach (`connect-pg-simple` backed by the existing Postgres instance vs. a stateless JWT) should be picked in Week 1 alongside the domain model — low-risk and well-documented, but the `Scenario.user_id` relationship depends on it being decided.

### 2.6 Prioritized Backlog (epic level)

| Pri. | Epic |
|---|---|
| P0 | Bundled historical price data ingestion |
| P0 | Return + covariance computation module (hand-written) |
| P0 | QP solver → efficient frontier (hand-written) — the core algorithmic contribution |
| P0 | Tangency portfolio + Sharpe ratio |
| P0 | API layer exposing scenario computation |
| P0 | React UI + frontier charting |
| P0 | User accounts (register/login/logout) + persisted scenario storage |
| P1 | Scenario comparison |
| P2 | **[Future]** Live data, leverage, backtesting tie-in |

### 2.7 Milestone Roadmap — 16 Weeks

| Week | Focus | Concrete deliverable | Depends on |
|---|---|---|---|
| 1 | Domain model + dataset prep | User/Scenario/Asset/FrontierPoint entities locked (Scenario FK's to User); bundled historical price dataset sourced and loaded into Postgres | — |
| 2–3 | Return + covariance module | Hand-written matrix ops (multiply, transpose, solve) and return/covariance estimation; unit-tested against a hand-computed small example | Wk 1 |
| 4–6 | QP solver / efficient frontier | The hard part — hand-written constrained optimization tracing the frontier; validated against a textbook reference case | Wk 2–3 |
| 7 | Tangency portfolio + Sharpe | Max-Sharpe computation layered on the frontier solver | Wk 4–6 |
| 8 | API layer + accounts | Express endpoints for scenario computation, plus register/login/logout and save/list/get/delete-scenario endpoints scoped to the authenticated user | Wk 7 |
| 9 | React UI + charting + auth pages | Asset/lookback selection form, frontier chart, login/register pages, protected routes | Wk 8 |
| 10 | Scenario comparison + history | Side-by-side comparison of 2+ scenarios; "My Scenarios" page listing a user's saved scenarios | Wk 9 |
| 11 | Testing & validation | Unit tests on the optimizer; reference-case validation documented | Wk 4–10 |
| 12 | Hardening | Input validation audit, numerical edge cases (singular matrices, degenerate baskets) | Wk 11 |
| 13 | Deployment | Free-tier hosting (DB + API + frontend) | Wk 12 |
| 14 | Documentation & report | Diagrams, written chapter content, API docs | Wk 13 |
| 15 | Buffer | Catch up on anything slipped; UI polish | Wk 14 |
| 16 | Defense prep | Demo rehearsal, Q&A prep, final bug sweep | Wk 15 |

**Week 1 checklist:**
- [ ] Lock the entity set: `User`, `Asset`, `PriceSeries`, `Scenario` (FK to `User`), `FrontierPoint`.
- [ ] Source a bundled historical daily-price dataset for ~15–20 diversified assets, 5–10 years.
- [ ] Provision Postgres; first migration loads the bundled price data plus a `users` table.
- [ ] Decide the auth/session approach (`bcrypt` + `express-session` backed by `connect-pg-simple`) — low-risk but needed before the `User`/`Scenario` relationship is final.
- [ ] Spike: prototype the unconstrained closed-form Markowitz solution on a 2–3 asset textbook example to validate the return/covariance math before touching the constrained solver.

---

## Architecture Preview

### Why This Stays a Simple Monolith

**Recommended approach:** one Express application with the optimization engine as its own isolated, independently testable module (e.g. `server/src/optimizer/`), a thin API layer with minimal single-role accounts for persistence, and a React frontend — no multi-tenant, no roles/admin workflow states. This is a deliberate reaction to the prior project's scope growth: the complexity budget still goes mostly into the algorithm, not a heavyweight permissions system — accounts here exist only so a user's scenarios survive a logout.

### Component Map

```
          Frontend — React (Vite)
   Auth pages · Asset/lookback selection · Frontier chart
                    │
         REST / JSON over HTTPS (session cookie)
                    ▼
      Express API — auth + validation middleware
                    │
                    ▼
   ┌────────────────────────────────────┐
   │  Optimizer module (hand-written)     │
   │  - return/covariance estimation      │
   │  - constrained QP solver             │
   │  - efficient frontier + tangency     │
   └────────────────────────────────────┘
                    │
                    ▼
        PostgreSQL (bundled price data,
            Users, and per-user scenarios)
```

### Technology Stack & Justification

| Layer | Choice | Why | Status |
|---|---|---|---|
| Frontend | React + Vite | Continuity with existing skillset | **[Recommended]** |
| Charting | Recharts or Chart.js | Rendering the already-computed frontier is UI, not the algorithmic contribution | **[Recommended]** |
| Backend | Node.js + Express | Continuity; no new language to learn with limited time | **[Recommended]** |
| Database access | `pg` (node-postgres), parameterized SQL | Same reasoning as the prior project — direct control, no ORM abstraction gap | **[Recommended]** |
| Auth | `bcrypt` (password hashing) + `express-session` backed by `connect-pg-simple` (session store in the same Postgres instance) | Zero new infra — reuses the existing DB instead of adding Redis or a third-party auth service; this is plumbing, not the algorithmic contribution, so a well-trodden library is the right call here (unlike the optimizer) | **[Recommended]** |
| Optimization engine | Hand-written matrix ops + constrained QP solver (`server/src/optimizer/`) | Program's own-implementation rule — this is the project's actual contribution | **[Confirmed — program requirement]** |
| Testing | Jest + Supertest | Continuity; same tooling already set up | **[Recommended]** |
| DB hosting | Neon or Supabase free tier | Zero budget | **[Recommended]** |
| App hosting | Render/Railway (API) + Vercel/Netlify (frontend) | Free tiers | **[Assumption]** |

**No PostGIS, no geospatial layer this time** — simpler infrastructure footprint than the prior project, since there's no location dimension.

---

## Recommended Next Task

**Phase 3 — Domain Modeling, then the QP-method spike.** Lock `User`/`Asset`/`PriceSeries`/`Scenario`/`FrontierPoint` (with `Scenario` FK'd to `User`) and source the bundled dataset (Week 1), then immediately spike the unconstrained closed-form Markowitz solution on a small textbook example (end of Week 1 checklist) — this validates the return/covariance math cheaply before committing to a constrained-QP method for Weeks 4–6, which is still the single highest-risk item in the whole roadmap. Accounts and scenario persistence (Weeks 8–10) are standard web-dev work layered on afterward — not a second research risk.
