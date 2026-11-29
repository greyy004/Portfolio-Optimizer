import { solveLinearSystem, dot } from '../../optimizer/linalg.js';
import {
  globalMinVarianceUnconstrained,
  portfolioReturn,
  portfolioVariance,
} from '../../optimizer/closedForm.js';

// --- The Week 1 validation fixture (plan.md §1.9, §2.7) ---
//
// A standard two-asset example, the kind taught in any introductory investments course:
// a bond fund and a stock fund.
//
//   Bond:  expected return 12%, standard deviation 15%
//   Stock: expected return 20%, standard deviation 30%
//   Correlation between them: 0.10
//
// This is a *derived* reference case, not a page citation from a specific textbook edition —
// re-derived here by hand from the standard two-asset minimum-variance formula so the expected
// numbers are auditable without needing the book in front of you. If a supervisor wants a
// literal textbook citation instead, swap these four input numbers for that example's; nothing
// else in this file or in closedForm.js needs to change.
//
// The classic two-asset closed form for the minimum-variance weight in the bond is:
//
//   w_bond = (σ_stock² − Cov) / (σ_stock² + σ_bond² − 2·Cov)
//
// With σ_bond² = 225, σ_stock² = 900, Cov = 0.10 × 15 × 30 = 45:
//
//   w_bond = (900 − 45) / (900 + 225 − 90) = 855 / 1035 = 19/23 ≈ 0.826087
//   w_stock = 1 − 19/23 = 4/23 ≈ 0.173913
//
// This file checks that the *general* n-asset formula implemented in closedForm.js
// (w = Σ⁻¹1 / 1ᵀΣ⁻¹1, which is what gets reused later for a 15-20 asset NEPSE basket) agrees
// with this textbook-standard two-asset formula. Two independently-derived formulas landing on
// the same answer is a stronger check than testing the general formula in isolation.

const BOND_RETURN = 12;
const STOCK_RETURN = 20;
const BOND_STDEV = 15;
const STOCK_STDEV = 30;
const CORRELATION = 0.1;

const covariance = [
  [BOND_STDEV * BOND_STDEV, CORRELATION * BOND_STDEV * STOCK_STDEV],
  [CORRELATION * BOND_STDEV * STOCK_STDEV, STOCK_STDEV * STOCK_STDEV],
];
const expectedReturns = [BOND_RETURN, STOCK_RETURN];

const EXPECTED_WEIGHT_BOND = 19 / 23;
const EXPECTED_WEIGHT_STOCK = 4 / 23;

describe('linalg.solveLinearSystem', () => {
  it('solves a known 2x2 system exactly', () => {
    // 2x + y = 5, x + 3y = 10  ->  x = 1, y = 3
    const x = solveLinearSystem(
      [
        [2, 1],
        [1, 3],
      ],
      [5, 10]
    );
    expect(x[0]).toBeCloseTo(1, 10);
    expect(x[1]).toBeCloseTo(3, 10);
  });

  it('rejects a singular matrix rather than returning a wrong answer', () => {
    expect(() =>
      solveLinearSystem(
        [
          [1, 2],
          [2, 4],
        ],
        [1, 2]
      )
    ).toThrow(/singular/);
  });

  // Found by adversarial testing (/pstack:interrogate): a shorter b silently indexed
  // undefined entries, producing NaN with no error at all.
  it('rejects a b vector that is shorter than A, rather than silently returning NaN', () => {
    expect(() =>
      solveLinearSystem(
        [
          [2, 0, 0],
          [0, 2, 0],
          [0, 0, 2],
        ],
        [4, 6]
      )
    ).toThrow(/length/);
  });
});

describe('closedForm.globalMinVarianceUnconstrained — Week 1 spike', () => {
  it('matches the textbook two-asset minimum-variance formula', () => {
    const weights = globalMinVarianceUnconstrained(covariance);

    expect(weights[0]).toBeCloseTo(EXPECTED_WEIGHT_BOND, 9);
    expect(weights[1]).toBeCloseTo(EXPECTED_WEIGHT_STOCK, 9);
  });

  it('produces weights that sum to 1', () => {
    const weights = globalMinVarianceUnconstrained(covariance);
    expect(dot(weights, [1, 1])).toBeCloseTo(1, 10);
  });

  it('produces the expected portfolio return and risk at the minimum-variance point', () => {
    const weights = [EXPECTED_WEIGHT_BOND, EXPECTED_WEIGHT_STOCK];

    const expectedReturnPct = portfolioReturn(weights, expectedReturns);
    const expectedVariance = portfolioVariance(weights, covariance);
    const expectedRiskPct = Math.sqrt(expectedVariance);

    // Hand-check: (19*12 + 4*20) / 23 = 308/23 ≈ 13.3913%
    expect(expectedReturnPct).toBeCloseTo(308 / 23, 6);
    // Hand-check: variance = (225*361 + 900*16 + 2*45*76) / 529 = 102465/529 ≈ 193.7713
    expect(expectedVariance).toBeCloseTo(102465 / 529, 4);
    expect(expectedRiskPct).toBeCloseTo(Math.sqrt(102465 / 529), 6);
  });

  it('is actually the minimum: any nearby feasible mix has equal or higher variance', () => {
    // Nudge weights slightly away from the computed minimum (keeping sum = 1) and confirm
    // variance only ever goes up. This is the real meaning of "minimum variance," independent
    // of the closed-form algebra above.
    const weights = globalMinVarianceUnconstrained(covariance);
    const baseline = portfolioVariance(weights, covariance);

    for (const delta of [-0.05, -0.01, 0.01, 0.05]) {
      const nudged = [weights[0] + delta, weights[1] - delta];
      const nudgedVariance = portfolioVariance(nudged, covariance);
      expect(nudgedVariance).toBeGreaterThanOrEqual(baseline - 1e-9);
    }
  });
});

describe('portfolioReturn / portfolioVariance — length validation and numerical floor', () => {
  // Found by adversarial testing: these used to hand-roll their own loops instead of going
  // through dot()/matVec(), so a length mismatch silently returned NaN (or, for variance,
  // crashed on an out-of-range read) instead of a clear error.
  it('portfolioReturn rejects a weights/expectedReturns length mismatch', () => {
    expect(() => portfolioReturn([0.3, 0.3, 0.4], [0.1, 0.2])).toThrow(/length mismatch/);
  });

  it('portfolioVariance rejects a weights/covariance length mismatch', () => {
    expect(() =>
      portfolioVariance(
        [0.3, 0.3, 0.4],
        [
          [0.04, 0],
          [0, 0.09],
        ]
      )
    ).toThrow(/length mismatch/);
  });

  // Found by adversarial testing: a Hilbert matrix is symmetric and strictly positive-definite
  // (a legitimate covariance-shaped input), but its condition number explodes with size,
  // causing catastrophic floating-point cancellation. The minimum-variance weights it produces
  // have components in the tens of millions, and without a floor, w'Σw came out as a provably
  // impossible negative number (-0.0348).
  it('never returns a negative variance, even from a numerically ill-conditioned matrix', () => {
    const n = 14;
    const hilbert = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => 1 / (i + j + 1)));
    const weights = globalMinVarianceUnconstrained(hilbert);
    const variance = portfolioVariance(weights, hilbert);
    expect(variance).toBeGreaterThanOrEqual(0);
  });
});
