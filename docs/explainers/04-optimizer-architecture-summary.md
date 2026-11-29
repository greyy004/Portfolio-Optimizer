# The math engine blueprint, in plain English

The full technical version of this is [`../optimizer-architecture.md`](../optimizer-architecture.md).
That document is written for implementing it. This one is written for understanding it. If a term
here is unfamiliar, check [02-finance-glossary.md](02-finance-glossary.md) first.

Nothing described here is built yet. This is the plan for what to build.

## The math module, as four steps in a row

The math lives in its own area of the server code, kept completely separate from anything
web-related (see [03-how-the-app-is-built.md](03-how-the-app-is-built.md) for why that separation
matters). Feeding a basket of assets through it happens in four steps, each one's output feeding
the next:

**Step 1 — turn prices into two summary numbers.** Take the daily closing prices for each chosen
asset over the chosen lookback window, and compute each asset's average yearly return, plus a
table showing how every pair of assets moves relative to each other (the covariance idea from the
glossary). Everything after this step only needs these two things, not the raw prices anymore.

**Step 2 — trace the efficient frontier.** Try out a large number of different possible mixes,
each one biased differently toward "maximize return" versus "minimize risk," and for each one,
solve for the best weights under the rule that weights can't be negative and must add up to 100%.
Plot each result's risk and return. That's the curve.

**Step 3 — find the single best risk-adjusted mix.** Separately, scan that curve for the one
point with the best Sharpe ratio (the tangency portfolio, see the glossary). There's a cheap
shortcut available here: try the simplest possible formula first, and only fall back to the more
expensive search if that formula happens to produce a negative weight (which isn't allowed).

**Step 4 — pick the point the user actually asked for.** If the user picked Conservative,
Balanced, or Aggressive, or typed in a specific target return, read off the matching point from
the curve already computed in Step 2. No new computation here — just picking a spot on a line you
already have.

## Why the build order matters

The riskiest part of this entire project is Step 2: correctly solving "best mix for a given
risk/return trade-off, with no negative weights" by hand, without using an existing optimization
library (that's the specific academic requirement this project is graded against). Because that's
the riskiest part, the plan is built to test it as early and as cheaply as possible, *before*
investing time in anything that depends on it:

1. First, before the hard solver is written at all, a simple version of the same math — one with
   no "can't be negative" rule, which has a direct textbook formula — gets built and checked
   against a known example from a finance textbook. If that doesn't match the textbook's known
   answer, nothing downstream has been built on a shaky foundation yet.
2. Only once that passes does work start on the harder version (the real Step 2, with the
   no-negative-weights rule), and it gets checked against the *same* textbook example again.
3. Only once *that* passes does work start on the account system, the web routes connecting
   the browser to this module, and wiring the Dashboard to real data instead of its current fake
   numbers. The plan deliberately keeps account/login work separate from the math work, because
   login is well-understood, low-risk plumbing — there's no reason to let it compete for time
   with the one part of the project that's genuinely hard to get right.

## The data this needs

Three things get stored in the database, beyond user accounts:

- **Asset** — the list of tickers/companies available to pick from (name, sector, symbol).
- **PriceSeries** — the actual historical daily closing prices behind each asset. This is read
  constantly but only ever written once, when the dataset is first loaded in.
- **Scenario** (plus the curve points that go with it) — only created when a signed-in user hits
  Save. Nothing here ever exists for a guest.

Your NEPSE dataset is meant to become the real content of Asset and PriceSeries. See
[05-your-nepse-dataset.md](05-your-nepse-dataset.md) for exactly what's in it and what still
needs deciding before it can be loaded in.
