import { expectedReturns, covarianceMatrix, regularizeCovariance } from '../../optimizer/statistics.js';

// Hand-computed fixture: two assets, three periods of returns, built from clean 10% moves
// (the same price path as returns.test.js), chosen so the mean/variance/covariance land on
// exact fractions instead of messy decimals.
//
// returns_A = [+0.10, +0.10, -0.10]   mean_A = (0.10+0.10-0.10)/3 = 1/30
// returns_B = [-0.10, +0.10, -0.10]   mean_B = -1/30
//
// Deviations from the mean:
//   A: 1/15, 1/15, -2/15        B: -1/15, 2/15, -1/15
// Sum of squared deviations: A = 6/225, B = 6/225
// Sample variance (N-1 = 2):  A = (6/225)/2 = 1/75,  B = 1/75
// Sum of cross-products: (1/15)(-1/15) + (1/15)(2/15) + (-2/15)(-1/15) = 3/225 = 1/75
// Sample covariance (N-1 = 2): (1/75)/2 = 1/150
const returns = [
  [0.1, -0.1],
  [0.1, 0.1],
  [-0.1, -0.1],
];

describe('expectedReturns', () => {
  it('matches the hand-computed mean at periodsPerYear = 1 (no scaling)', () => {
    const mu = expectedReturns(returns, 1);
    expect(mu[0]).toBeCloseTo(1 / 30, 10);
    expect(mu[1]).toBeCloseTo(-1 / 30, 10);
  });

  it('scales linearly with periodsPerYear', () => {
    const unscaled = expectedReturns(returns, 1);
    const annualized = expectedReturns(returns, 252);
    expect(annualized[0]).toBeCloseTo(unscaled[0] * 252, 8);
    expect(annualized[1]).toBeCloseTo(unscaled[1] * 252, 8);
  });
});

describe('covarianceMatrix', () => {
  it('matches the hand-computed variance/covariance at periodsPerYear = 1', () => {
    const Sigma = covarianceMatrix(returns, 1);
    expect(Sigma[0][0]).toBeCloseTo(1 / 75, 10); // variance of A
    expect(Sigma[1][1]).toBeCloseTo(1 / 75, 10); // variance of B
    expect(Sigma[0][1]).toBeCloseTo(1 / 150, 10); // covariance(A, B)
    expect(Sigma[1][0]).toBeCloseTo(1 / 150, 10); // symmetric
  });

  it('rejects fewer than 2 periods', () => {
    expect(() => covarianceMatrix([[0.1, 0.1]], 1)).toThrow(/at least 2 periods/);
  });
});

describe('regularizeCovariance', () => {
  it('adds epsilon only to the diagonal, leaving off-diagonal entries untouched', () => {
    const Sigma = covarianceMatrix(returns, 1);
    const regularized = regularizeCovariance(Sigma, 1e-6);
    expect(regularized[0][0]).toBeCloseTo(Sigma[0][0] + 1e-6, 12);
    expect(regularized[1][1]).toBeCloseTo(Sigma[1][1] + 1e-6, 12);
    expect(regularized[0][1]).toBeCloseTo(Sigma[0][1], 12);
  });
});
