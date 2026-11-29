// Turns raw prices into a returns matrix. Pure function, no I/O — loading prices and aligning
// dates across a chosen asset basket is an API-layer concern (see
// docs/optimizer-architecture.md §3.3), not the optimizer's job.

// priceMatrix[t][i] = closing price of asset i on day t, already aligned on a common date axis
// by the caller. Returns one fewer row than the input (the first day has no prior-day return).
export function computeReturns(priceMatrix, method = 'simple') {
  const days = priceMatrix.length;
  if (days < 2) throw new Error('computeReturns: need at least 2 days of prices');
  const assetCount = priceMatrix[0].length;

  const returns = [];
  for (let t = 1; t < days; t++) {
    const row = new Array(assetCount);
    for (let i = 0; i < assetCount; i++) {
      const prev = priceMatrix[t - 1][i];
      const curr = priceMatrix[t][i];
      row[i] = method === 'log' ? Math.log(curr / prev) : curr / prev - 1;
    }
    returns.push(row);
  }
  return returns;
}

// Shared annualization convention — one place, so every caller scales the same way.
// Mean and variance both scale linearly with the number of periods; volatility (a standard
// deviation) is annualized by taking the square root of the annualized variance, not by
// calling this a second time on an already-periodic stdev.
export function annualize(periodicValue, periodsPerYear) {
  return periodicValue * periodsPerYear;
}

// Raw NEPSE price history (and likely other emerging-market exchanges exported the same way)
// is not corporate-action adjusted: a bonus share issue or rights issue dilutes the per-share
// price without a real loss of value, and shows up in the data as an ordinary single-day price
// drop indistinguishable from a real crash. Without a corporate-actions table to back-adjust
// against, the only data-driven signal available is the exchange's own daily circuit breaker —
// a move bigger than that literally could not have happened as real trading, so treating it as
// a missing observation (replacing it with 0) is more honest than feeding it into the mean and
// covariance as if it were real information. This is a documented data-hygiene step, not part
// of the optimizer's algorithmic contribution — same category as covariance regularization.
//
// maxAbsReturn defaults to 0.20 (20%), comfortably above NEPSE's realistic circuit-breaker
// range; retune per-market if this module is ever pointed at a different exchange's data.
//
// Also catches NaN, not just values over the threshold: two consecutive days both recorded as
// price 0 produce 0/0 - 1 = NaN, and `Math.abs(NaN) > maxAbsReturn` is false (every comparison
// involving NaN is), so that case would otherwise sail straight through uncaught while the
// single-zero-price Infinity case was already caught — an inconsistent, easy-to-miss gap.
export function capExtremeReturns(returns, maxAbsReturn = 0.2) {
  return returns.map((row) =>
    row.map((r) => (!Number.isFinite(r) || Math.abs(r) > maxAbsReturn ? 0 : r))
  );
}
