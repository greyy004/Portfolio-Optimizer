# Finance glossary (plain English, SecLuva-specific)

Each term below is defined plainly first, then tied to exactly how it's used in this project.
Terms are listed roughly in the order you'd need them, not alphabetically.

**Asset** — anything you can put money into: a stock, a bond, gold, etc. In SecLuva, "asset" just
means one row in the list you pick from (one stock, say).

**Portfolio** — the whole collection of things you've put money into, and how much of each. "80%
in Stock A, 20% in Stock B" is a portfolio.

**Weight / allocation** — the percentage of a portfolio going into one specific asset. Weights in
this project always add up to 100%, and are never negative (see "long-only" below).

**Return** — how much more money an investment is expected to make you, shown as a percent per
year. Computed from historical prices: look at how the price moved over the chosen number of
years, average it out, and scale it to a yearly figure.

**Risk (volatility)** — how much an investment's return has historically bounced around, also
shown as a percent. A low-risk asset's price barely moves; a high-risk one swings a lot. Risk
isn't "bad" by itself, it's just unpredictability — the question is always risk *relative to* the
return you're getting for it.

**Diversification** — spreading money across assets that don't all move the same way at the same
time, so the portfolio's overall swings are smaller than you'd expect from just averaging each
asset's own risk. This is the mathematical reason mixing investments can beat putting everything
into the single best-looking one.

**Covariance** — a number describing whether two assets tend to move together, move oppositely,
or move independently. This is what makes diversification computable instead of just a vague
intuition — if you know how every pair of assets in a basket moves relative to each other, you
can compute exactly how much a given mix's swings will cancel out.

**Efficient frontier** — if you plotted every possible portfolio mix as a dot (risk on one axis,
return on the other), the efficient frontier is the curve traced by the best mixes: for every
risk level, the highest return achievable at that risk. Nothing beats a point on this curve for
its risk level. This is the curve shown on SecLuva's Dashboard chart.

**Risk-free rate** — the return from something treated as essentially guaranteed (in real life,
something like a government bond or a savings account). It's used as a baseline: if a risky
portfolio only returns a little more than the risk-free rate, taking on that risk barely paid
off. The user types this number in on the Dashboard.

**Sharpe ratio** — a single number measuring how much extra return a portfolio earns per unit of
risk, above the risk-free rate. Higher is better. It's how SecLuva compares portfolios that have
different risk levels on a level footing, instead of just "which one has the biggest number."

**Tangency portfolio / max-Sharpe portfolio** — the one specific point on the efficient frontier
with the best Sharpe ratio: the single "most efficient" mix, independent of how much risk any
particular person wants to take. It's the "MAX_SHARPE" marker on the Dashboard chart.

**Risk tolerance** (Conservative / Balanced / Aggressive) — the user's personal choice of how much
risk they're comfortable with. This doesn't change the curve itself, it just changes *which point*
on the already-computed curve gets highlighted as the recommendation. Conservative picks a
low-risk point, Aggressive picks a high-risk/high-return point, Balanced picks something near the
tangency portfolio.

**Long-only, no leverage** — a simplifying rule this project uses: you can only hold a *positive*
amount of each asset (no negative weights, which in real finance would mean "betting against" an
asset, called short-selling), and the weights must add up to exactly 100% (you can't invest more
money than you have, called leverage, or leave money uninvested). This keeps the math problem
much simpler, at the cost of not modeling those more advanced, riskier strategies. That's a
deliberate scope decision, not an oversight.

**Lookback window** — how many years of past price history are used to estimate an asset's
return and risk (1, 3, 5, or 10 years in the UI). A longer window smooths out short-term noise but
may include conditions that no longer apply; it's a real trade-off, not a technicality.

**Scenario** — SecLuva's word for one saved computation: the exact basket of assets, lookback
window, risk-free rate, and risk tolerance you chose, plus the curve and recommendation it
produced. Saving one requires being signed in.
