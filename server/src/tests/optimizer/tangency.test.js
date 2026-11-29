import { traceEfficientFrontier } from '../../optimizer/frontier.js';
import { computeTangencyPortfolio } from '../../optimizer/tangency.js';

describe('computeTangencyPortfolio — closed-form path', () => {
  // Bond 12%/15%, stock 20%/30%, correlation 0.10, risk-free rate 4%.
  // By hand: excess returns = [8, 16]. Sigma^-1 * excess, normalized to sum to 1, gives
  // exactly [2/3, 1/3] here (both positive, so the closed form is feasible and should be
  // used directly, with no fallback to the frontier).
  const covariance = [
    [225, 45],
    [45, 900],
  ];
  const expectedReturns = [12, 20];
  const riskFreeRate = 4;

  it('matches the hand-worked closed-form answer when it is already feasible', () => {
    const result = computeTangencyPortfolio(expectedReturns, covariance, riskFreeRate, []);
    expect(result.weights[0]).toBeCloseTo(2 / 3, 9);
    expect(result.weights[1]).toBeCloseTo(1 / 3, 9);
  });

  it('reports a Sharpe ratio consistent with its own return and risk', () => {
    const result = computeTangencyPortfolio(expectedReturns, covariance, riskFreeRate, []);
    const recomputedSharpe = (result.ret - riskFreeRate) / result.risk;
    expect(result.sharpe).toBeCloseTo(recomputedSharpe, 9);
  });
});

describe('computeTangencyPortfolio — fallback path', () => {
  // The same highly-correlated pair used in the constrained-solver tests: the unconstrained
  // tangency formula wants to short the higher-variance asset, which long-only forbids, so
  // this must fall back to scanning the frontier instead of using the closed form.
  const covariance = [
    [100, 285],
    [285, 900],
  ];
  const equalReturns = [10, 10];
  const riskFreeRate = 0;

  it('falls back to the frontier and returns its single best-Sharpe point', () => {
    const frontier = traceEfficientFrontier(equalReturns, covariance);
    const result = computeTangencyPortfolio(equalReturns, covariance, riskFreeRate, frontier);

    // Brute-force the same frontier array independently and confirm the fallback actually
    // found the best point in it, not just some feasible point.
    let bestSharpe = -Infinity;
    for (const point of frontier) {
      if (point.risk === 0) continue;
      bestSharpe = Math.max(bestSharpe, (point.ret - riskFreeRate) / point.risk);
    }
    expect(result.sharpe).toBeCloseTo(bestSharpe, 9);
  });

  it('throws a clear error if the closed form is infeasible and no frontier is given', () => {
    expect(() =>
      computeTangencyPortfolio(equalReturns, covariance, riskFreeRate, [])
    ).toThrow(/infeasible/);
  });
});
