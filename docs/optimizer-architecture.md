# SecLuva Optimizer — Architecture

Design for building the hand-written optimization engine (`server/src/optimizer/`), the data
model it feeds and is fed by, and the API contract connecting it to the Express layer and the
React client. No implementation code — module boundaries, function shapes, data flow, and
sequencing only. Grounded entirely in `plan.md`; where this document and `plan.md` could be read
differently, `plan.md` wins.

This was produced by running three independent candidate designs in parallel and synthesizing
them — see "Provenance" at the end for what was picked from where and why.

## 0. Hard constraints (from plan.md)

1. **Own-implementation rule** (FR-03, §1.7): return/covariance estimation, the constrained
   solver, and the tangency calculation are hand-written — no external optimization/finance
   library. Basic matrix primitives are hand-written too, inside the optimizer module.
2. **Long-only, no leverage** (§1.7): `wᵢ ≥ 0`, `Σwᵢ = 1`.
3. **Guest vs. saved** (FR-13 vs. FR-09): guests compute ad-hoc, never persisted. Only a
   signed-in user persists a named `Scenario`.
4. **Decoupling** (NFR Maintainability): the optimizer module has zero dependency on Express,
   `req`/`res`, sessions, or `pg`. Pure functions over plain numbers and arrays.
5. **Validation fixture + spike** (§1.9, §2.4, Week 1 checklist): a known textbook example with a
   published closed-form frontier is the correctness oracle. The unconstrained closed-form
   solution is built and validated *first*, before the constrained solver is touched.
6. **Auth stays cheap** (§2.4, §2.7 Week 8): bcrypt + express-session + connect-pg-simple, built
   Week 8, must not consume the Weeks 4–6 solver risk buffer.

## 1. The optimizer module (`server/src/optimizer/`)

Everything here is pure: plain numbers/arrays/objects in, plain numbers/arrays/objects out. No
I/O, no mutation of arguments, no knowledge of where the data came from or where the answer goes.
This is what "independently testable and decoupled" means concretely — every function is
Jest-testable with literal arrays, no Express or Postgres running.

```
server/src/optimizer/
├── linalg.js            Hand-written matrix/vector primitives
├── returns.js           Prices -> returns matrix, annualization helper
├── statistics.js        Expected returns, covariance, ridge regularization
├── closedForm.js         Unconstrained Markowitz solution (spike target + tangency fast path)
├── constrainedSolver.js  Simplex projection + projected gradient descent
├── frontier.js           Sweeps the solver to trace the frontier; target/risk-tolerance lookup
├── tangency.js            Max-Sharpe portfolio
├── validate.js            Input guards (asset count, NaN/degenerate data, ill-conditioning)
├── index.js               Public facade — the only file the Express layer imports
└── __fixtures__/          Textbook reference case(s), reused Week 1 and Weeks 4-6
```

The API layer imports only `index.js`. Everything else is module-internal — one reviewable seam.

### 1.1 `linalg.js` — hand-written primitives

- `transpose(A)`, `matMultiply(A, B)`, `matVecMultiply(A, v)`, `dot(u, v)`
- `solveLinearSystem(A, b) -> x` — Gaussian elimination with partial pivoting, solving `Ax = b`
  directly rather than computing `A⁻¹` and multiplying (better-conditioned, and this is the one
  general linear solve the closed-form layer needs).
- `identity(n)`

Gaussian elimination with partial pivoting over Cholesky: it's the more broadly teachable and
defensible primitive for a capstone defense, and at ≤15 assets the speed difference against a
symmetry-exploiting factorization is irrelevant.

### 1.2 `returns.js` / `statistics.js` — moments from prices (FR-02)

- `computeReturns(priceMatrix, method: 'simple'|'log') -> returns` — `priceMatrix` is
  days × assets, aligned/trimmed by the service layer before this is called.
- `annualize(periodicValue, periodsPerYear)` — one shared scaling helper (×252 for mean return,
  √252 for volatility), so the annualization convention lives in exactly one place.
- `expectedReturns(returns) -> mu`, `covarianceMatrix(returns) -> Sigma` (sample covariance,
  N−1 denominator).
- `regularizeCovariance(Sigma, epsilon) -> Sigma'` — adds `epsilon·I` when a cheap
  condition/determinant check flags near-singularity. Documented as a standard ridge technique,
  not part of the algorithmic contribution.

`mu` and `Sigma` are the only two things the solver needs. This is the seam the Week 1 spike
validates, and the seam that lets the solver be tested against a textbook `(mu, Sigma)` fixture
with no price data involved at all.

### 1.3 `closedForm.js` — unconstrained Markowitz solution

Exists for two reasons, not one: it's the Week-1 spike target, and it's reused as a cheap fast
path inside tangency (§1.6).

- `globalMinVarianceUnconstrained(mu, Sigma) -> weights` — `w = Σ⁻¹1 / (1ᵀΣ⁻¹1)`, via
  `solveLinearSystem(Sigma, ones)`.
- `twoFundFrontierPoint(mu, Sigma, targetReturn) -> weights` — classic two-fund Lagrangian form
  using scalars `a = 1ᵀΣ⁻¹1`, `b = 1ᵀΣ⁻¹μ`, `c = μᵀΣ⁻¹μ`, each obtained by solving `Σx = 1` and
  `Σx = μ` once and reusing both solutions. No long-only constraint here — weights can come out
  negative. That's expected; it's exactly the boundary the spike is meant to probe before the
  constrained solver exists.

### 1.4 `constrainedSolver.js` — the core contribution (FR-03, Weeks 4–6)

**The optimization problem**, for a given risk-aversion coefficient `λ ≥ 0`:

```
maximize    wᵀμ − (λ/2)·wᵀΣw
subject to  Σwᵢ = 1,  wᵢ ≥ 0
```

- `projectOntoSimplex(v) -> w` — the standard O(n log n) sort-based Euclidean projection onto
  `{w : w ≥ 0, Σw = 1}` (Duchi et al. / Michelot). The one non-trivial primitive the solver needs;
  independently testable in isolation (feed arbitrary vectors, check the output is the closest
  valid simplex point).
- `minVarianceForRiskAversion(mu, Sigma, lambda, options: {maxIters, tol, stepSize}) ->
  {weights, iterations, converged}` — gradient step `w ← w − η∇f(w)` where `∇f = λΣw − μ`, then
  `w ← projectOntoSimplex(w)`, repeat to tolerance or `maxIters`. Convexity guarantees global
  convergence for a small-enough step size — slow convergence is a tuning problem, not a
  correctness problem.

**Why risk-aversion (`λ`) sweep rather than a direct target-return parameterization.** This was
the one place the three independent design passes split, and it's worth being explicit about why
the λ-sweep wins. Projecting onto the simplex alone has a simple, standard closed-form algorithm.
Projecting onto the *intersection* of the simplex and an extra affine constraint (`wᵀμ = target`)
— which a target-return-parameterized solver would need every iteration — is a materially harder
primitive (alternating/Dykstra-style projection, or a simplex projection adapted for the extra
equality). One candidate design chose that harder path anyway, since it maps more literally onto
FR-05's "target return" wording; the other two independently rejected it for the same reason:
added implementation risk on the single highest-risk item in the project, for no correctness gain
— sweeping λ and then interpolating (§1.5) satisfies FR-05 just as well. Two independent
rejections of the same alternative, for the same concrete technical reason, is a stronger signal
than either one alone. **λ-sweep + plain simplex projection is the chosen path.**

### 1.5 `frontier.js` — tracing + target lookup (FR-03/FR-05)

- `traceEfficientFrontier(mu, Sigma, options: {numPoints, lambdaMin, lambdaMax}) ->
  FrontierPoint[]` — calls `minVarianceForRiskAversion` once per λ in a log-spaced sweep (default
  20–50 points per the performance NFR; the exact λ range is tuned during Weeks 4–6 validation
  against the textbook fixture, since the "right" range depends on `Σ`'s scale), converts each
  result to `{weights, ret: dot(mu, weights), risk: sqrt(wᵀΣw), lambda}`, sorted by risk
  ascending, near-duplicate points collapsed.

  ```
  FrontierPoint = { ret: number, risk: number, weights: number[] }
  ```

- `recommendAllocation(frontier, target: {targetReturn} | {riskTolerance:
  "Conservative"|"Balanced"|"Aggressive"}) -> FrontierPoint` — **lives inside the optimizer
  module, not the controller.** This was the second place the three designs split: one put this
  function in the Express controller on the reasoning that "Conservative/Balanced/Aggressive" is
  a UX decision, not math. The majority view — and the one adopted here — is that FR-05's own
  wording ("recommended allocation ... interpolated along the frontier") describes a
  deterministic, testable transformation over an array the module already owns: given a numeric
  target, find the two bracketing frontier points and interpolate the *weights*, then recompute
  risk from the interpolated weights (risk is not linear in weights, so interpolating it directly
  would be subtly wrong); given an enum, map it to a percentile along the already-sorted frontier
  array (Conservative → low-risk end, Aggressive → the highest-return computed point, Balanced →
  the point nearest the tangency portfolio's risk) rather than inventing a second numeric scale
  the user never sees. None of this needs `req`/`res` to be correct or testable, so it stays a
  pure function next to the data it operates on. This function never re-solves — it's
  post-processing over the frontier array already computed, which keeps "pick a risk tolerance"
  instant once the frontier is in hand.

### 1.6 `tangency.js` — max-Sharpe portfolio (FR-04, Week 7)

`computeTangencyPortfolio(mu, Sigma, riskFreeRate, frontierPoints) -> {weights, ret, risk,
sharpe}`.

Approach, in order:
1. Try the closed-form unconstrained tangency formula (`w ∝ Σ⁻¹(μ − rf·1)`, normalized to sum to
   1, via `closedForm.js`). An unconstrained optimum that happens to already satisfy the omitted
   constraints (`w ≥ 0`) is automatically the constrained optimum too — this is a real fact about
   constrained optimization, not a heuristic. If every weight comes out non-negative, use it
   directly. One linear solve, no iteration.
2. If any weight is negative, fall back to a 1-D maximization of the Sharpe ratio
   `(ret − rf)/risk` over the λ-parameterization: scan the already-computed `frontierPoints` for
   the best Sharpe ratio, then refine with a short golden-section/bisection search between the two
   best-bracketing points (reusing `minVarianceForRiskAversion` at the refined λ).

This is the cheapest-correct-answer-first design: the common case costs one linear solve, and the
fallback only runs when the cheap path is provably not the answer.

### 1.7 `validate.js` — input guards (FR-08, numerical stability NFR)

A dedicated file, not folded into the service layer, so the module has its own defensive boundary
and its own unit tests rather than trusting every caller to pre-filter bad input:

- `validateComputeInputs({priceMatrix, assetCount}) -> {ok, errors}` — enforces ≥2 assets,
  sufficient observations for the requested lookback, no NaN/Inf, positive prices, and flags a
  near-singular `Σ` (condition check) so the caller can decide to apply ridge or reject. The
  service layer calls this before `index.js`, but the module owning its own guards means a
  degenerate basket fails loudly and in one place, not wherever it happens to first produce a NaN.

### 1.8 `index.js` — the public facade

```
computeFrontier(input: OptimizerInput) -> OptimizerResult

OptimizerInput = {
  priceMatrix: number[][],   // days x assets, already aligned by the caller
  assetIds: string[],
  riskFreeRate: number,      // annualized fraction
  points?: number,           // frontier resolution, default ~30
  ridge?: number,            // default 0
  target?: {targetReturn: number} | {riskTolerance: string},
}

OptimizerResult = {
  assets: Array<{id, risk, ret}>,     // per-asset scatter points (FR-06)
  frontier: FrontierPoint[],          // low -> high risk
  tangency: {weights, risk, ret, sharpe},
  recommended?: FrontierPoint,        // present iff `target` was given
  meta: {converged, ridgeApplied, periodsPerYear},
}
```

`computeFrontier` is thin orchestration: `validate → estimate (mu, Sigma) → traceEfficientFrontier
→ computeTangencyPortfolio → recommendAllocation (if target given) → assemble`. It never touches
HTTP or the DB.

## 2. Data model

Five entities, Postgres via `pg` with parameterized SQL (no ORM — consistent with the existing
`server/src/config/db.js` pool).

| Entity | Key fields | Notes |
|---|---|---|
| **User** | `id`, `email` (unique), `password_hash`, `created_at` | bcrypt hash, never returned or logged. |
| **Asset** | `id`, `ticker` (unique), `name`, `sector` | Bundled universe, static reference data, loaded once by a Week 1 seed migration. |
| **PriceSeries** | `id`, `asset_id` (FK), `date`, `close_price` | One row per asset per trading day. `unique(asset_id, date)`, indexed on the same pair for fast lookback slicing. Static/read-only at runtime (live data is explicitly Future, FR-10). |
| **Scenario** | `id`, `user_id` (FK, **not null**), `name`, `lookback_window`, `risk_free_rate`, `target_mode`, `target_value`, `created_at` | Belongs to exactly one user. |
| **ScenarioAsset** (join) | `scenario_id` (FK), `asset_id` (FK) | Normalized, not a `text[]`/JSON column — a stale or mistyped ticker is caught by the FK, and scenarios become queryable by asset membership. A `text[]` column is the documented fallback if Week 1 time pressure demands it. |
| **FrontierPoint** | `id`, `scenario_id` (FK, cascade delete), `seq_index`, `ret`, `risk`, `weights` (JSONB), `is_tangency`, `is_recommended` | Persists the already-computed curve for a saved scenario so revisiting it never recomputes. |

```
User (1) ──< (N) Scenario (1) ──< (N) FrontierPoint
Scenario (N) ──< ScenarioAsset >── (N) Asset (1) ──< (N) PriceSeries
```

### 2.1 Guest compute vs. saved Scenario

The central asymmetry, enforced structurally rather than by a permissions check:

- **Guest compute** has no row anywhere. Request → resolve tickers to `Asset` rows → load the
  relevant `PriceSeries` window (the only DB reads) → `computeFrontier` runs in memory → the
  result is serialized straight into the HTTP response and discarded server-side. No `Scenario`
  row with a null `user_id`, no anonymous-scenario table, no server-side session state. The
  compute code path has no `INSERT` at all — FR-13's "never persisted" is true by construction,
  not by a check that could be bypassed.
- **A saved Scenario** only comes from the save endpoint, which requires an authenticated
  session. Critically, the server does **not** trust a client-submitted result blob as the thing
  it persists — save takes the same inputs a compute request would, re-runs `computeFrontier`
  server-side, and persists *that* result. A client can't submit fabricated numbers to be saved
  under their account, and "guest compute" and "save" are the same optimizer call with a
  different persistence decision afterward, not two different computations.
- `Scenario.user_id` is therefore not nullable. A nullable FK would imply anonymous-scenario rows
  exist, directly contradicting the written business rule, and would force every ownership check
  to special-case `user_id IS NULL`.
- Revisiting a saved scenario reads the persisted `FrontierPoint` rows rather than recomputing —
  the solver is iterative, so two separate runs could in principle converge to marginally
  different weights; persisting guarantees a user sees exactly what they saved.

## 3. API contract

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/api/assets` | public | bundled universe for the selection rail (FR-01) |
| POST | `/api/frontier/compute` | **public** | compute an ad-hoc frontier (FR-02/03/04/05/13) |
| POST | `/api/auth/register`, `/login`, `/logout` | public / auth | account + session (FR-09) |
| GET | `/api/auth/me` | public | bootstraps client auth state |
| POST | `/api/scenarios` | **auth** | save a named scenario (FR-09) |
| GET | `/api/scenarios`, `/api/scenarios/:id` | auth | list / fetch (own only, FR-07/09) |
| DELETE | `/api/scenarios/:id` | auth | delete (own only) |

The one line that encodes the whole guest/saved policy: compute is public, scenario-save is
auth-gated.

### 3.1 `POST /api/frontier/compute`

```json
// request
{
  "assetTickers": ["BND", "VTI", "JNJ", "GLD", "VNQ", "XOM"],
  "lookbackWindow": "5Y",
  "riskFreeRate": 4.5,
  "target": { "riskTolerance": "Balanced" }
}
```

```json
// response (200)
{
  "assets": [{ "ticker": "BND", "name": "...", "sector": "...", "risk": 4.0, "ret": 2.5 }],
  "frontier": [{ "risk": 5.0, "ret": 3.0, "weights": [{"ticker": "BND", "weight": 0.8}] }],
  "tangency": { "risk": 17.5, "ret": 11.2, "sharpe": 0.41, "weights": [...] },
  "recommended": { "risk": 13.0, "ret": 9.2, "sharpe": 0.36, "weights": [...] },
  "meta": { "lookbackWindow": "5Y", "riskFreeRate": 4.5, "assetCount": 6, "converged": true }
}
```

**Units:** the optimizer core works in fractions (`0.085`); the controller multiplies by 100 on
the way out, so the client and `Dashboard.jsx`'s axes (`domain={[0,28]}`, `tickFormatter={v =>
\`${v}%\`}`) consume percentages directly. Keeping the conversion at the HTTP boundary keeps the
math module unit-clean — it never has to know which convention the UI prefers.

**Mapping onto `Dashboard.jsx`'s current mock** (the mock is effectively a frozen sample
response, which is why its shape is treated as a contract):

| Mock constant | Response field |
|---|---|
| `ASSET_UNIVERSE` risk/ret | `response.assets` |
| `FRONTIER` | `response.frontier`, reduced to `{risk, ret}` for the `<Line>` |
| `YOUR_PORTFOLIO` | `response.recommended` |
| `MAX_SHARPE` | `response.tangency` |
| `ALLOCATION` | `response.recommended.weights` |
| stat tiles (return/volatility/Sharpe) | `recommended.ret` / `.risk` / `.sharpe` |

`{risk, ret}` key names are kept verbatim so Recharts' `dataKey="ret"`/`dataKey="risk"` bindings
survive the swap from mock constants to live data with minimal churn.

**Errors:** `400 {error, details}` for bad input (FR-08 — fewer than 2 assets, unknown ticker,
insane lookback); `422` if the solver can't resolve even with ridge applied; `503` if the
`PriceSeries` read fails (mirrors the existing health-check error pattern).

### 3.2 `POST /api/scenarios`

Same request shape as §3.1 plus `name`. The server recomputes server-side (never trusts a
client-sent frontier, §2.1) and persists. Response `201`: `{id, name, createdAt, ...same payload
shape as §3.1}`. `GET /api/scenarios/:id` and `DELETE` both carry `WHERE id = $1 AND user_id =
$2`, and a mismatch returns `404` (not `403`, to avoid leaking whether the id exists at all).

### 3.3 Express ↔ optimizer seam

The controller is the only thing that bridges HTTP/DB and the pure core:

1. Parse and validate the request (FR-08 enum/count checks).
2. Resolve `tickers → asset_ids`, map `lookbackWindow → a date range`.
3. Read `PriceSeries` for those assets over the window; **align on common dates and trim** to the
   overlapping range — this alignment is an API-layer responsibility, the optimizer assumes a
   clean rectangular `days × assets` matrix.
4. Call `computeFrontier(input)` — the single crossing point into the module.
5. Convert fractions to percents, shape the JSON, respond.

The optimizer never learns where its prices came from or where its answer goes.

## 4. Build sequencing across the 16 weeks

The one principle driving the order: **de-risk the math before building anything on top of it,
and keep auth out of the solver's risk window.**

| Week(s) | Work | Why |
|---|---|---|
| **1** | Lock the five entities; migrate + seed bundled price data. Write `linalg.js` under test. Run the **closed-form spike**: `closedForm.js` against a small, sourced textbook 2–3 asset example with a published closed-form frontier (a worked example from a standard investments text, or an instructor-approved synthetic fixture). Save it as `__fixtures__/textbookCase.js` for reuse in Weeks 4–6. | Validates the linear-algebra primitives and the mean/covariance sign conventions with ~5 functions and no iteration/convergence behavior to debug — before a month is spent on the constrained solver. **This is the gate: the constrained solver doesn't start until the spike passes.** |
| **2–3** | `returns.js` + `statistics.js`, unit-tested against hand-computed small examples. | The dependency every later layer sits on; the simplest correctness check (arithmetic, no convergence to debug). |
| **4–6** | `constrainedSolver.js` + `frontier.js`. Validated two ways against the Week 1 fixture: (a) where the unconstrained optimum is already long-only feasible, the constrained solver must converge to the same point — a cross-check between two independently-reasoned code paths; (b) new constructed cases where the unconstrained optimum goes negative, checking the constrained solver correctly clips to a boundary. | The single highest-risk item in the roadmap. Nothing else competes for these weeks. |
| **7** | `tangency.js`, layered on the now-trusted frontier output. | Low marginal risk once Weeks 4–6 land; the closed-form-first approach (§1.6) makes the common case nearly free. |
| **8** | Two tracks in parallel, because the solver risk is already retired: (1) the Express layer — controller + `POST /api/frontier/compute`, `GET /api/assets`; (2) auth — bcrypt/express-session/connect-pg-simple, `/api/auth/*`, `/api/scenarios/*`. | Plan.md is explicit that auth is well-trodden plumbing, not research, and placing it *after* the solver (not interleaved) is what keeps it from eating the risk buffer. |
| **9** | React UI: wire `Dashboard.jsx` to the real response shape (§3.1), replacing the mocked constants; login/register pages. | The mock's shape was designed in §3.1 specifically so this is close to a drop-in swap. |
| **10** | `POST/GET/DELETE /api/scenarios`, "My Scenarios" page, scenario comparison (FR-07). | Depends on auth (Week 8) and the compute path both being stable. |
| **11** | The optimizer test suite made permanent, plus degenerate-input cases (single asset, duplicated/perfectly-correlated assets exercising `regularizeCovariance`). | Consolidates what Weeks 1 and 4–6 validated ad hoc into a durable regression suite. |
| **12** | Hardening: `validate.js` paths, ridge tuning, edge cases against the real pipeline. | Done once the happy path is fully wired, so edge cases are tested against the real thing, not a stub. |
| **13–16** | Deployment, docs, buffer, defense prep. | Per plan.md §2.7; no optimizer-specific work expected barring bug fixes from hardening. |

Guest-first falls out naturally: the public compute endpoint (Week 8) works before any auth UI
exists, so the core demo is never blocked on the account system, and the entire math contribution
stays demo-able even if accounts slip.

## 5. Alternatives considered and rejected

- **Target-return parameterization of the solver, instead of risk-aversion (λ).** Maps more
  literally onto FR-05's wording, but requires projecting onto the simplex intersected with an
  extra affine equality every iteration — a harder, less-standard primitive than plain simplex
  projection, for no correctness gain once `recommendAllocation` (§1.5) exists. Rejected
  independently by two of three design passes for this exact reason.
- **Active-set method.** More numerically exact in the KKT sense, avoids PGD's step-size tuning.
  Rejected as the primary path: correct working-set management (adding/dropping active bound
  constraints, handling cycling on degenerate bases) is materially more hand-implementation risk
  than one well-documented simplex-projection primitive, on the single highest-risk item in the
  project. Left as a documented fallback if Weeks 4–6 reveal convergence problems on larger
  baskets, and as a plausible Week 15 stretch goal (a second solver to cross-validate the first).
- **The critical-line algorithm (CLA).** Most faithful to Markowitz's original formulation,
  produces the exact piecewise-linear frontier rather than a discretized approximation. Rejected
  as too complex to implement correctly in one semester — plan.md's own risk table flags it as
  "more faithful... more complex to implement." Reserved for the written report's future-work
  discussion, not an in-timeline contingency.
- **FR-05 risk-tolerance resolution in the Express controller, instead of inside the optimizer
  module.** Argued as "a product/UX decision, not math." Rejected here because the actual
  transformation — interpolating over an already-computed array given a target — is deterministic
  and independently testable without any web awareness, which is exactly what the decoupling NFR
  rewards; keeping it in the module also means the frontier's own shape (and the risk-tolerance
  percentile convention) can be unit-tested together, in one place.
- **Nullable `Scenario.user_id` for "anonymous scenarios," or TTL-persisted guest computes.**
  Both would let a guest result survive a page refresh or be revisited. Rejected because the
  written business rule is explicit that guest computation is never persisted, and either
  approach reintroduces exactly the "does this row belong to someone" ambiguity the ownership
  check (NFR security) is built to avoid. Modeling non-persistence as "the save endpoint simply
  never ran" is strictly simpler and makes the invariant unbreakable.
- **`text[]`/JSON column for a scenario's asset basket, instead of the `ScenarioAsset` join
  table.** Lower effort. Kept as the documented fallback if Week 1 time runs short, but not the
  default — the join table gives referential integrity (a retired or mistyped ticker is caught by
  the FK) and lets scenarios be queried by asset membership directly.

## Provenance

Three independent design passes were run against the same brief and the same `plan.md`
constraints. They converged, without any coordination, on: the five-entity data model including
the `ScenarioAsset` join table; guest-compute-has-no-row plus recompute-on-save as the
persistence policy; PGD on the simplex as the solver family; and the Week-1-spike-gates-the-solver
sequencing almost table-for-table. That convergence is itself signal — it's shipped as-is, with no
graft needed on any of it.

Two genuine disagreements were found and resolved, not averaged:
- **Solver parameterization** — one pass chose target-return parameterization; the other two
  independently rejected it for the same harder-projection reason (§5). The majority's λ-sweep is
  what's written above.
- **Where FR-05 resolution lives** — one pass placed it in the controller; the other two kept it
  in the optimizer module. The majority's placement is what's written above (§1.5).

One design choice was adopted from a single pass on technical merit alone, not majority: the
closed-form-first tangency approach (§1.6), which is a provably correct shortcut (an unconstrained
optimum satisfying omitted constraints is automatically the constrained optimum) that the other
two passes didn't use, each instead always running an iterative search.

No dedicated cross-vendor judge model was available in this session's configuration (the
configured judge pool resolves to the same vendor as the synthesizing model), so this synthesis
was done by direct comparison of all three candidates against the rubric below, rather than by a
separate judge.

**Rubric used to compare candidates:** (1) rigor/safety of the constrained-QP approach, (2) module
purity and Jest-testability against a textbook fixture, (3) fit of the data model to the
guest-vs-saved distinction, (4) whether sequencing actually gates the solver behind the Week-1
spike, (5) clarity and low-churn fit of the API contract against `Dashboard.jsx`'s existing mock,
(6) single ownership of each piece of state (price caching, numerical tolerances, scenario
persistence).
