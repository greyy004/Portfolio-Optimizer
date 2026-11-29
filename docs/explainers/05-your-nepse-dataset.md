# Your NEPSE dataset, and what to do with it

This covers what's actually inside `dataset/` in this project, and the decisions you need to
make before it can become real data behind the app. Nothing here requires writing code yet — this
is about understanding the data and making a few calls.

## What's in the folder

- **`dataset/companies_with_details.csv`** — one row per listed security: its name, its ticker
  symbol, its sector, and its total share count. This maps almost directly onto the app's
  `Asset` table (see [04-optimizer-architecture-summary.md](04-optimizer-architecture-summary.md)).
- **`dataset/By_Stock/By_Stock/<SYMBOL>.csv`** — one file per ticker, one row per trading day,
  with that day's closing price (plus some extra columns: number of trades, day's high/low,
  volume, the previous day's close). Only the date and closing price actually matter to the math;
  the rest is noise for this purpose, though trading volume is useful for judging how liquid
  (easily tradeable) a stock is.
- **`dataset/By_Date/By_Date/<DATE>.csv`** — the same information, reorganized by date instead of
  by ticker. Not needed for loading the app's data — `By_Stock` is already in the shape the app
  needs (one series per asset).
- **Date range:** 2012-06-03 through 2022-07-08. That's about 10 years, which comfortably covers
  the app's longest lookback option (10Y).

## Three decisions to make before this gets loaded

**1. Which tickers to actually use.** The folder has 588 per-ticker files, but a lot of them are
corporate debentures (a kind of loan, not a stock) or promoter shares (a restricted share class),
neither of which fits what this app is recommending. The real sector breakdown in the data looks
like this:

| Sector | Count |
|---|---|
| Microfinance | 61 |
| Corporate Debenture | 52 |
| Hydro Power | 50 |
| Commercial Banks | 27 |
| Finance | 26 |
| Mutual Fund | 26 |
| Development Banks | 25 |
| Manufacturing And Processing | 19 |
| Non Life Insurance | 18 |
| Life Insurance | 12 |
| Investment | 6 |
| Hotels | 5 |
| Tradings | 4 |
| Others | 3 |
| Preferred Stock | 1 |

A diversified basket of 15-20 ordinary stocks (skipping Corporate Debenture and Mutual Fund,
which aren't quite the same kind of thing as a company's stock) might look like this —
one or two per sector, picked for having the longest, most complete price history:

| Sector | Ticker | Company |
|---|---|---|
| Commercial Banks | NABIL | Nabil Bank Limited |
| Commercial Banks | EBL | Everest Bank Limited |
| Hydro Power | CHCL | Chilime Hydropower Company Limited |
| Hydro Power | AHPC | Arun Valley Hydropower Development Co. Ltd. |
| Development Banks | MNBBL | Muktinath Bikas Bank Ltd. |
| Finance | ICFC | ICFC Finance Limited |
| Manufacturing And Processing | HDL | Himalayan Distillery Limited |
| Non Life Insurance | SICL | Shikhar Insurance Co. Ltd. |
| Non Life Insurance | SIC | Sagarmatha Insurance Co. Ltd. |
| Life Insurance | NLIC | Nepal Life Insurance Co. Ltd. |
| Hotels | OHL | Oriental Hotels Limited |
| Investment | CIT | Citizen Investment Trust |

That's 12 — add a few more (another bank, another hydro company) to land in the 15-20 range plan.md
asks for. This is a starting suggestion, not a final answer; the real requirement is "diversified
across sectors, with clean long-running history," and this list satisfies that.

**2. The trading calendar isn't the one most financial formulas assume.** A lot of standard
finance math assumes a 5-day trading week (Monday-Friday), because that's how US markets work,
and "252 trading days a year" is a number baked into a lot of textbook formulas for exactly that
reason. NEPSE trades Sunday through Thursday and closes for different holidays, so the real
number of trading days per year in this data is almost certainly different from 252. Before
trusting any yearly return/risk number computed from this data, that number should be counted
from the data itself, not assumed. The architecture blueprint already treats this as a setting
rather than a hardcoded number, specifically for this reason.

**3. Not every stock trades every day.** Some tickers will have gaps (a day with no trades at
all). Before combining several tickers into one mix, their price histories need to be lined up on
a shared set of dates, dropping any day where that isn't possible for the whole basket. This is a
data-preparation step, not a math problem.

## Two real data-quality problems found while building this (and how they're handled)

This dataset is raw, as pulled from Kaggle — nobody cleaned it first. Two concrete problems
turned up while actually running real numbers through the math engine, both now fixed in the
committed code (`server/src/optimizer/returns.js`), not just worked around once and forgotten.

**A single day where every stock's closing price is recorded as `0.0`.** On 2022-04-07, every
ticker checked shows a closing price of exactly zero, while that same day's trading volume and
high/low prices look completely normal. That's a bad row in the export, not a real halt in
trading — a `0` price would otherwise silently turn into a division-by-zero and poison every
return calculation downstream. The fix: when loading prices, any row with a closing price of 0
or less is skipped entirely for that date, for that ticker.

**Price drops that are too large to be real trading, because the data isn't adjusted for bonus
shares.** Nepali companies issue bonus shares often — existing shareholders get free extra
shares, which dilutes the per-share price without destroying any real value. A properly
maintained price series accounts for this (an "adjusted close"). This dataset doesn't: a bonus
share issue just shows up as an ordinary-looking overnight price drop, often 20-50% in a single
day. Checking the 12-stock basket above, every single ticker has at least one day like this
across the 2017-2022 window, and several cluster right around mid-July (Nepali fiscal year-end)
or mid-April (Nepali New Year) — exactly when annual general meetings and bonus-share
announcements happen. NEPSE's own circuit breaker makes a genuine single-day move that large
essentially impossible, so these are artifacts, not crashes.

Why this matters concretely: running the actual numbers with and without this fix changed
results enough to flip signs. NABIL's 5-year expected return went from -5.5% (raw) to +6.0%
(cleaned) — the raw number was actively wrong, not just slightly off, because one or two fake
-20%-plus days were dragging the whole 5-year average down. The fix, `capExtremeReturns()` in
`returns.js`: any single-day return bigger than 20% in either direction gets treated as a missing
observation (set to 0) rather than real information, since there's no corporate-actions table in
this dataset to properly back-adjust against instead. This is a documented, tunable threshold,
not a silent rewrite of your price history — the raw prices are never altered, only the
return calculated from them for that one day.

## What "loading it" actually means

Once the basket is chosen, this is a one-time setup step (not something that happens on every
visit to the site): read `companies_with_details.csv` into the `Asset` table, and read each
chosen ticker's file from `By_Stock/By_Stock/` into the `PriceSeries` table. After that, the
database holds everything the math engine needs, and nothing about the raw CSV files matters to
the running app anymore.
