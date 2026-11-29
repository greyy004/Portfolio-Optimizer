import { computeReturns, annualize, capExtremeReturns } from '../../optimizer/returns.js';

describe('computeReturns', () => {
  it('matches hand-computed returns for a clean +10%/+10%/-10% price path', () => {
    // Asset A: 100 -> 110 (+10%) -> 121 (+10%) -> 108.9 (-10%)
    const priceMatrix = [
      [100, 200],
      [110, 180],
      [121, 198],
      [108.9, 178.2],
    ];
    const returns = computeReturns(priceMatrix);

    expect(returns).toHaveLength(3);
    expect(returns[0][0]).toBeCloseTo(0.1, 10);
    expect(returns[1][0]).toBeCloseTo(0.1, 10);
    expect(returns[2][0]).toBeCloseTo(-0.1, 10);

    // Asset B: 200 -> 180 (-10%) -> 198 (+10%) -> 178.2 (-10%)
    expect(returns[0][1]).toBeCloseTo(-0.1, 10);
    expect(returns[1][1]).toBeCloseTo(0.1, 10);
    expect(returns[2][1]).toBeCloseTo(-0.1, 10);
  });

  it('computes log returns when asked', () => {
    const priceMatrix = [[100], [110]];
    const returns = computeReturns(priceMatrix, 'log');
    expect(returns[0][0]).toBeCloseTo(Math.log(1.1), 10);
  });

  it('rejects fewer than 2 days of prices', () => {
    expect(() => computeReturns([[100]])).toThrow(/at least 2 days/);
  });
});

describe('annualize', () => {
  it('scales linearly by the number of periods', () => {
    expect(annualize(0.001, 252)).toBeCloseTo(0.252, 10);
    expect(annualize(0.001, 0)).toBe(0);
  });
});

describe('capExtremeReturns', () => {
  it('zeroes out a single-day move beyond the threshold, leaving normal days untouched', () => {
    // Asset A: an ordinary +2% day, then an unadjusted-bonus-share-style -45% day, then
    // another ordinary day. Asset B: never moves beyond the threshold at all.
    const returns = [
      [0.02, 0.01],
      [-0.45, 0.015],
      [0.03, -0.02],
    ];
    const cleaned = capExtremeReturns(returns, 0.2);

    expect(cleaned[0][0]).toBeCloseTo(0.02, 10); // untouched
    expect(cleaned[1][0]).toBe(0); // the -45% day is zeroed
    expect(cleaned[2][0]).toBeCloseTo(0.03, 10); // untouched
    // Asset B never exceeded the threshold, so it should be identical throughout.
    expect(cleaned[0][1]).toBeCloseTo(0.01, 10);
    expect(cleaned[1][1]).toBeCloseTo(0.015, 10);
    expect(cleaned[2][1]).toBeCloseTo(-0.02, 10);
  });

  it('flags a move in either direction, not just drops', () => {
    const cleaned = capExtremeReturns([[0.5, -0.5]], 0.2);
    expect(cleaned[0][0]).toBe(0);
    expect(cleaned[0][1]).toBe(0);
  });

  it('treats a move exactly at the threshold as still real (strictly greater than, not >=)', () => {
    const cleaned = capExtremeReturns([[0.2]], 0.2);
    expect(cleaned[0][0]).toBeCloseTo(0.2, 10);
  });

  it('does not mutate the input matrix', () => {
    const returns = [[0.5]];
    capExtremeReturns(returns, 0.2);
    expect(returns[0][0]).toBe(0.5);
  });

  // Found by adversarial testing (/pstack:interrogate): two consecutive days both reported as
  // price 0 produce 0/0 - 1 = NaN, and `Math.abs(NaN) > threshold` is false for every threshold
  // (any comparison with NaN is), so the old implementation let this specific case sail through
  // uncaught while an ordinary single-zero-price Infinity *was* already caught.
  it('also catches NaN, not just values over the threshold', () => {
    const cleaned = capExtremeReturns([[NaN, Infinity, -Infinity, 0.03]], 0.2);
    expect(cleaned[0]).toEqual([0, 0, 0, 0.03]);
  });
});
