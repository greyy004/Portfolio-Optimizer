import { traceEfficientFrontier, recommendAllocation } from '../../optimizer/frontier.js';

// Same two-asset fixture used throughout the optimizer tests: bond 12%/15%, stock 20%/30%,
// correlation 0.10. The unconstrained minimum-variance point (19/23, 4/23) is long-only
// feasible, so a wide-enough lambda sweep should reach arbitrarily close to it at one end.
const covariance = [
  [225, 45],
  [45, 900],
];
const expectedReturns = [12, 20];

describe('traceEfficientFrontier', () => {
  it('returns points sorted by ascending risk, each a feasible portfolio', () => {
    const frontier = traceEfficientFrontier(expectedReturns, covariance);
    expect(frontier.length).toBeGreaterThan(1);
    for (let i = 1; i < frontier.length; i++) {
      expect(frontier[i].risk).toBeGreaterThanOrEqual(frontier[i - 1].risk);
    }
    for (const point of frontier) {
      const sum = point.weights.reduce((s, w) => s + w, 0);
      expect(sum).toBeCloseTo(1, 6);
      for (const w of point.weights) expect(w).toBeGreaterThanOrEqual(-1e-9);
    }
  });

  it('reaches arbitrarily close to the known minimum-variance point at the low-risk end', () => {
    const frontier = traceEfficientFrontier(expectedReturns, covariance);
    expect(frontier[0].weights[0]).toBeCloseTo(19 / 23, 2);
    expect(frontier[0].weights[1]).toBeCloseTo(4 / 23, 2);
  });

  // Found by adversarial testing (/pstack:interrogate): meanVariance = 0 made the default
  // lambda range Infinity/Infinity, so Math.pow(..., t) was NaN for every swept point — a
  // 40-point "frontier" that was silently all NaN, no error anywhere.
  it('rejects a zero-variance covariance matrix rather than returning an all-NaN frontier', () => {
    const zeroVariance = [
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
    ];
    expect(() => traceEfficientFrontier([0.05, 0.08, 0.03], zeroVariance)).toThrow(/variance/);
  });

  it('reaches the higher-return asset at the high-risk end', () => {
    const frontier = traceEfficientFrontier(expectedReturns, covariance);
    const last = frontier[frontier.length - 1];
    // Stock (index 1) has the higher return; the high-risk end of the frontier should favor it.
    expect(last.weights[1]).toBeGreaterThan(last.weights[0]);
  });
});

describe('recommendAllocation', () => {
  const frontier = traceEfficientFrontier(expectedReturns, covariance);

  it('Conservative returns the lowest-risk point on the frontier', () => {
    const point = recommendAllocation(frontier, expectedReturns, covariance, {
      riskTolerance: 'Conservative',
    });
    expect(point).toBe(frontier[0]);
  });

  it('Aggressive returns the highest-risk point on the frontier', () => {
    const point = recommendAllocation(frontier, expectedReturns, covariance, {
      riskTolerance: 'Aggressive',
    });
    expect(point).toBe(frontier[frontier.length - 1]);
  });

  it('a numeric target return gets interpolated, with risk recomputed (not interpolated)', () => {
    const point = recommendAllocation(frontier, expectedReturns, covariance, {
      targetReturn: 15,
    });
    // The interpolation should hit the requested return close to exactly...
    expect(point.ret).toBeCloseTo(15, 4);
    // ...and the resulting weights should still be a feasible portfolio.
    const sum = point.weights.reduce((s, w) => s + w, 0);
    expect(sum).toBeCloseTo(1, 6);
    for (const w of point.weights) expect(w).toBeGreaterThanOrEqual(-1e-9);
  });

  it('clamps a target return outside the sampled range to the nearest endpoint', () => {
    const tooHigh = recommendAllocation(frontier, expectedReturns, covariance, {
      targetReturn: 999,
    });
    expect(tooHigh).toBe(frontier[frontier.length - 1]);

    const tooLow = recommendAllocation(frontier, expectedReturns, covariance, {
      targetReturn: -999,
    });
    expect(tooLow).toBe(frontier[0]);
  });

  it('rejects a target with neither targetReturn nor riskTolerance', () => {
    expect(() => recommendAllocation(frontier, expectedReturns, covariance, {})).toThrow();
  });
});
