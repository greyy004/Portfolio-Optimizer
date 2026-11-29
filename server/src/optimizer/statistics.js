// FR-02: turns a returns matrix into the two numbers every downstream optimizer step consumes —
// an expected-return vector and a covariance matrix. Pure, no knowledge of where the returns
// came from.

// returns[t][i] = asset i's return on period t. periodsPerYear scales the per-period mean up to
// an annual figure (252 for a 5-day trading week; this project's own NEPSE data should use its
// own observed trading-days-per-year, not the US-market 252 — see
// docs/explainers/05-your-nepse-dataset.md).
export function expectedReturns(returns, periodsPerYear) {
  const periods = returns.length;
  const assetCount = returns[0].length;
  const mu = new Array(assetCount).fill(0);
  for (let i = 0; i < assetCount; i++) {
    let sum = 0;
    for (let t = 0; t < periods; t++) sum += returns[t][i];
    mu[i] = (sum / periods) * periodsPerYear;
  }
  return mu;
}

// Sample covariance (N-1 denominator), annualized the same way as expectedReturns.
export function covarianceMatrix(returns, periodsPerYear) {
  const periods = returns.length;
  const assetCount = returns[0].length;
  if (periods < 2) throw new Error('covarianceMatrix: need at least 2 periods');

  const means = new Array(assetCount).fill(0);
  for (let i = 0; i < assetCount; i++) {
    let sum = 0;
    for (let t = 0; t < periods; t++) sum += returns[t][i];
    means[i] = sum / periods;
  }

  const Sigma = Array.from({ length: assetCount }, () => new Array(assetCount).fill(0));
  for (let i = 0; i < assetCount; i++) {
    for (let j = 0; j < assetCount; j++) {
      let sum = 0;
      for (let t = 0; t < periods; t++) {
        sum += (returns[t][i] - means[i]) * (returns[t][j] - means[j]);
      }
      Sigma[i][j] = (sum / (periods - 1)) * periodsPerYear;
    }
  }
  return Sigma;
}

// Adds a small ridge term so a near-singular covariance matrix (e.g. two near-duplicate assets)
// degrades gracefully instead of making the later linear solve blow up. Not part of the
// "novel" algorithmic contribution — this is a standard, documented regularization technique.
export function regularizeCovariance(Sigma, epsilon) {
  const n = Sigma.length;
  return Sigma.map((row, i) => row.map((value, j) => (i === j ? value + epsilon : value)));
}
