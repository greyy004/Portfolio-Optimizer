import {
  projectOntoSimplex,
  minVarianceForRiskAversion,
} from '../../optimizer/constrainedSolver.js';

describe('projectOntoSimplex', () => {
  it('leaves an already-feasible point unchanged', () => {
    const w = projectOntoSimplex([0.3, 0.7]);
    expect(w[0]).toBeCloseTo(0.3, 10);
    expect(w[1]).toBeCloseTo(0.7, 10);
  });

  it('matches a hand-worked case where every entry needs the same shift', () => {
    // v = [0.9, 0.9], sum = 1.8. Both entries tied, so the valid prefix is k=2:
    // tau = (1.8 - 1) / 2 = 0.4, giving w = [0.5, 0.5].
    const w = projectOntoSimplex([0.9, 0.9]);
    expect(w[0]).toBeCloseTo(0.5, 10);
    expect(w[1]).toBeCloseTo(0.5, 10);
  });

  it('matches a hand-worked case where a negative entry gets clipped to exactly 0', () => {
    // v = [1.5, -0.5], sum = 1 already, but w_2 is negative, so it must move.
    // k=1: tau = (1.5 - 1)/1 = 0.5, and 1.5 - 0.5 = 1.0 > 0, so k=1 is valid.
    // k=2: tau = (1.0 - 1)/2 = 0, and -0.5 - 0 = -0.5, not > 0, so k=2 is invalid.
    // Largest valid k is 1, tau = 0.5 -> w = [max(1.5-0.5,0), max(-0.5-0.5,0)] = [1, 0].
    const w = projectOntoSimplex([1.5, -0.5]);
    expect(w[0]).toBeCloseTo(1, 10);
    expect(w[1]).toBeCloseTo(0, 10);
  });

  it('always returns a point that sums to 1 and has no negative entries', () => {
    const w = projectOntoSimplex([5, -3, 0.2, -1, 2]);
    const sum = w.reduce((s, wi) => s + wi, 0);
    expect(sum).toBeCloseTo(1, 10);
    for (const wi of w) expect(wi).toBeGreaterThanOrEqual(0);
  });
});

describe('minVarianceForRiskAversion', () => {
  // Same two-asset fixture as the Week 1 spike (closedForm.test.js): bond 12%/15%,
  // stock 20%/30%, correlation 0.10. The unconstrained minimum-variance weights, 19/23 and
  // 4/23, are already long-only feasible, so at a large risk-aversion the constrained solver
  // should converge to the *same* point the already-validated closed form produces.
  const feasibleCovariance = [
    [225, 45],
    [45, 900],
  ];
  const feasibleReturns = [12, 20];

  it('agrees with the Week 1 closed-form answer when the constraint is not binding', () => {
    const { weights, converged } = minVarianceForRiskAversion(
      feasibleReturns,
      feasibleCovariance,
      1000
    );
    expect(converged).toBe(true);
    expect(weights[0]).toBeCloseTo(19 / 23, 3);
    expect(weights[1]).toBeCloseTo(4 / 23, 3);
  });

  // Two highly correlated assets (correlation 0.95) where the *unconstrained* minimum-variance
  // formula wants to short the higher-variance asset (a classic hedge trade): solving
  // w_Y = (sigma_X^2 - Cov) / (sigma_X^2 + sigma_Y^2 - 2*Cov) with sigma_X^2=100, sigma_Y^2=900,
  // Cov=285 gives w_Y = -185/430 ≈ -0.43, which long-only forbids. Because the feasible
  // region [0,1] sits entirely on the decreasing side of this convex variance curve, the
  // true constrained optimum is the corner [1, 0] — all weight on the lower-variance asset,
  // not some blended compromise.
  const correlatedCovariance = [
    [100, 285],
    [285, 900],
  ];
  const equalReturns = [10, 10]; // equal returns, so only the risk term matters

  it('clips to the feasible boundary when the unconstrained optimum would go negative', () => {
    const { weights, converged } = minVarianceForRiskAversion(
      equalReturns,
      correlatedCovariance,
      100
    );
    expect(converged).toBe(true);
    expect(weights[0]).toBeCloseTo(1, 6);
    expect(weights[1]).toBeCloseTo(0, 6);
  });

  it('favors the higher-return asset as risk-aversion approaches zero', () => {
    const { weights } = minVarianceForRiskAversion(feasibleReturns, feasibleCovariance, 0.001);
    // Stock (index 1) has the higher return (20% vs 12%); with almost no risk penalty,
    // the solver should push almost all weight there.
    expect(weights[1]).toBeGreaterThan(weights[0]);
  });

  it('always returns a feasible portfolio: no negative weights, sums to 1', () => {
    const { weights } = minVarianceForRiskAversion(equalReturns, correlatedCovariance, 50);
    const sum = weights.reduce((s, w) => s + w, 0);
    expect(sum).toBeCloseTo(1, 8);
    for (const w of weights) expect(w).toBeGreaterThanOrEqual(0);
  });
});
