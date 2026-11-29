# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Investor/user (primary):** anyone exploring portfolio allocation — explicitly a non-finance-expert, per the stated usability target ("a non-finance-expert gets a result in a few clicks, no unexplained jargon"). An account is required before using any part of the product (see Capabilities and Constraints — login is mandatory app-wide, confirmed this session; there is no unauthenticated/guest path).
- **Registered user:** the only user role — logs in, picks an asset basket + lookback window + risk-free rate + risk appetite, views the computed efficient frontier, and optionally saves/names a scenario to revisit in a later session.
- Single-role tool by design — no multi-tenant structure, roles, or admin/shared views. A user only ever sees their own scenarios.

## Product Purpose

Computes and visualizes the efficient frontier (Markowitz mean-variance optimization) for a user-selected basket of assets, and recommends a specific allocation for a stated risk tolerance. Every step of the math — expected return, covariance, the constrained optimization solver, and the max-Sharpe tangency portfolio — is implemented from first principles, not called from a finance/optimization library. Success means a working end-to-end demo (pick assets → see the frontier → get a recommendation) whose output matches a published textbook reference case within numerical tolerance, delivered inside a 16-week academic timeline.

## Positioning

Unlike retail trading apps (no optimization guidance at all), robo-advisors (optimization exists but as an opaque black box), or institutional tools (Bloomberg/FactSet/commercial quant platforms — accurate but priced and designed for institutions, not an individual or a student), SecLuva makes every step of the Markowitz method visible and hand-computed, free to use, and sized for a single investor comparing a handful of named scenarios.

## Operating Context

- Academic capstone project, one 16-week semester, zero/near-zero budget, single-instance deployment with no HA/SLA requirement.
- Evaluated by an academic supervisor and demonstrated at a capstone defense — the audience for "why is this hand-written, not a library call" is that evaluation, not an end customer.
- Core user workflow: pick 2+ assets from a bundled historical dataset and a lookback window (1/3/5/10 years) → enter a risk-free rate → pick a risk appetite (Conservative/Balanced/Aggressive) or a target return → view the frontier chart, the individual assets, and the recommended point → optionally save the whole setup as a named scenario and compare 2+ scenarios side by side later.
- Login/registration gates the entire product in this project's current confirmed direction — not just scenario persistence (see note under Capabilities and Constraints about a documentation/implementation conflict this creates).

## Capabilities and Constraints

- **Login is mandatory app-wide — confirmed this session.** There is no guest/unauthenticated computation path. *Open conflict to resolve later, not fixed as part of this init:* `plan.md` §1.9/FR-13 still lists guest access as "[Recommended]" and pending instructor sign-off, and the already-built `Landing.jsx` copy plus `docs/explainers/01-the-problem-and-the-product.md` both currently describe and advertise guest computation as settled product behavior ("Anyone can compute a frontier as a guest"). Those will need to be rewritten to match mandatory login before they're accurate.
- Long-only, no leverage: all portfolio weights ≥ 0 and sum to 1.
- **Program requirement:** the core algorithmic modules — return/covariance estimation, the constrained optimization solver that traces the efficient frontier, and the Sharpe-ratio tangency calculation — must be the student's own hand-written implementation, not a finance/optimization library (no `cvxpy`, no `PyPortfolioOpt`-equivalent, no black-box QP solver). General infrastructure (web framework, DB driver, a charting library that only renders an already-computed frontier) is exempt. Still open per `plan.md` §1.9: whether basic matrix primitives (multiply/transpose/solve) must also be hand-written, or count as infrastructure — currently recommended in-scope-to-hand-write, pending instructor confirmation.
- Which numerical method solves the constrained QP (projected gradient descent vs. active-set vs. critical-line algorithm) is still undecided — the single biggest technical risk in the project per `plan.md` §1.9/§2.4.
- Historical price data is static and bundled for MVP — no live market-data dependency.
- Risk-free rate is a fixed/configurable input, not fetched live.
- Returns are annualized via the trading-day count actually present in the data, not a hardcoded 252 — the bundled dataset is the Nepal Stock Exchange (NEPSE), which trades Sunday–Thursday on a different holiday calendar than US markets, so 252 cannot be assumed.
- Auth is plain email/password: `bcrypt` + `express-session` backed by `connect-pg-simple`. No OAuth, no MFA, no password-reset-via-email flow.
- Accounts exist so a user's scenarios survive a logout, not to introduce roles or org structure.

## Brand Commitments

Name: **SecLuva**, stylized **SECLUVA** in the wordmark. A `Mark` component (`client/src/components/Mark.jsx`) and a `FrontierMark` component already exist as logo-mark assets. Beyond the name and these mark components, no voice, personality, or visual-identity constraint is confirmed as locked brand truth — the current landing-page copy and visual language are work in progress, not a settled brand (visual-world decisions belong to `new-work`/`document`, not here).

## Evidence on Hand

- **Bundled historical dataset:** Nepal Stock Exchange (NEPSE) daily closing prices, 2012-06-03 through 2022-07-08 (~10 years), sourced from Kaggle (raw/uncleaned). `dataset/companies_with_details.csv` (ticker/name/sector/share count), `dataset/By_Stock/By_Stock/<TICKER>.csv` (one file per ticker — the shape the app needs), `dataset/By_Date/By_Date/<DATE>.csv` (same data, reorganized by date, not needed for loading). Not yet loaded into the app's database.
- A documented, non-final starter basket of ~12 diversified NEPSE tickers across sectors (Commercial Banks, Hydro Power, Development Banks, Finance, Manufacturing, Non Life/Life Insurance, Hotels, Investment) is proposed in `docs/explainers/05-your-nepse-dataset.md`, short of the 15–20 range `plan.md` targets.
- Two real data-quality fixes already implemented in `server/src/optimizer/returns.js`: rows with a recorded closing price ≤ 0 are skipped (one date, 2022-04-07, had every ticker at exactly 0.0 — a bad export row, not a trading halt); single-day returns beyond ±20% are capped/treated as missing (`capExtremeReturns()`), because the dataset isn't adjusted for Nepali companies' frequent bonus-share issues, which otherwise show up as fake 20–50% overnight price drops. Measured impact: NABIL's 5-year expected return flipped from -5.5% (raw) to +6.0% (cleaned).
- **Current build status** (per `docs/explainers/01-the-problem-and-the-product.md`, may have drifted since): Landing, Login, Register, Dashboard, and "My Scenarios" pages exist visually. The Dashboard currently shows fabricated example numbers, labeled as such on the page. Login/registration forms submit to the right endpoints but there is no real account system on the server yet, so they currently fail. The real math engine (return/covariance/solver/tangency) does not exist yet beyond an architecture blueprint (`docs/optimizer-architecture.md`) — `server/src/optimizer/` contains stub/partial files.
- No real testimonials, customer logos, press coverage, or pricing exist, and none should be fabricated.

## Product Principles

1. Every number shown must be traceable to hand-written math for the optimizer's core modules — never a black-box library call.
2. Single-role tool: no multi-tenant structure, roles, or admin/shared views; a user only ever sees their own data.
3. Long-only, no-leverage simplicity over generality, to keep the constrained optimization tractable within a one-semester timeline.
4. A non-finance-expert gets a usable result in a few clicks, with no unexplained jargon.
5. Login is required before any part of the product is used — there is no unauthenticated/guest path (confirmed this session; supersedes `plan.md`'s still-open FR-13 until that doc is updated to match).

## Accessibility & Inclusion

No formal accessibility standard has been established for this project. The existing frontier chart SVG already carries a descriptive `aria-label` as a baseline, but this is not evidence of a confirmed accessibility requirement beyond ordinary usability.
