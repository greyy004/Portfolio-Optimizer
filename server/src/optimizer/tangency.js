// FR-04: the max-Sharpe (tangency) portfolio.
//
// Tries the closed-form unconstrained formula first: w ∝ Σ⁻¹(μ − rf·1), normalized to sum to
// 1. An unconstrained optimum that happens to already satisfy the dropped constraint (w ≥ 0)
// is automatically the constrained optimum too — a real fact about constrained optimization,
// not a heuristic — so this is the cheap common case: one linear solve, no iteration.
//
// If any weight comes out negative, falls back to scanning the already-traced frontier for
// the point with the best Sharpe ratio.

import { solveLinearSystem } from './linalg.js';
import { portfolioReturn, portfolioVariance } from './closedForm.js';

export function computeTangencyPortfolio(mu, Sigma, riskFreeRate, frontier) {
  const excessReturns = mu.map((mui) => mui - riskFreeRate);
  const raw = solveLinearSystem(Sigma, excessReturns); // Σ⁻¹(μ - rf·1)
  const total = raw.reduce((sum, xi) => sum + xi, 0);

  if (total > 0) {
    const weights = raw.map((xi) => xi / total);
    if (weights.every((w) => w >= -1e-9)) {
      const feasible = normalize(weights.map((w) => Math.max(w, 0)));
      return finalize(feasible, mu, Sigma, riskFreeRate);
    }
  }

  return fallbackFromFrontier(mu, Sigma, riskFreeRate, frontier);
}

function finalize(weights, mu, Sigma, riskFreeRate) {
  const ret = portfolioReturn(weights, mu);
  const risk = Math.sqrt(Math.max(portfolioVariance(weights, Sigma), 0));
  const sharpe = risk === 0 ? 0 : (ret - riskFreeRate) / risk;
  return { weights, ret, risk, sharpe };
}

function normalize(weights) {
  const sum = weights.reduce((s, w) => s + w, 0);
  if (sum === 0) return weights;
  return weights.map((w) => w / sum);
}

function fallbackFromFrontier(mu, Sigma, riskFreeRate, frontier) {
  if (!frontier || frontier.length === 0) {
    throw new Error(
      'computeTangencyPortfolio: the closed form was infeasible (would require a negative ' +
        'weight) and no frontier was supplied for the fallback'
    );
  }
  let best = null;
  let bestSharpe = -Infinity;
  for (const point of frontier) {
    if (point.risk === 0) continue;
    const sharpe = (point.ret - riskFreeRate) / point.risk;
    if (sharpe > bestSharpe) {
      bestSharpe = sharpe;
      best = point;
    }
  }
  if (!best) {
    throw new Error('computeTangencyPortfolio: no usable frontier point for the fallback');
  }
  return { weights: best.weights, ret: best.ret, risk: best.risk, sharpe: bestSharpe };
}
