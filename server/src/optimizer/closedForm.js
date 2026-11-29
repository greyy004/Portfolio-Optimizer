// The unconstrained Markowitz solution — the Week 1 spike target (plan.md §1.9, §2.7).
// No long-only rule, no target-return constraint, just "minimize risk subject to weights
// summing to 1." This exists to validate the return/covariance math cheaply, before any
// iterative constrained solver is written (see docs/optimizer-architecture.md §1.3).

import { solveLinearSystem, dot, matVec } from "./linalg.js";

// Global minimum-variance portfolio: minimize w'Σw subject to sum(w) = 1.
// Closed form: w = Σ⁻¹1 / (1ᵀΣ⁻¹1), computed via one linear solve rather than a matrix inverse.
export function globalMinVarianceUnconstrained(covariance) {
  const n = covariance.length;
  const ones = new Array(n).fill(1);
  const x = solveLinearSystem(covariance, ones); // x = Σ⁻¹1
  const total = x.reduce((sum, xi) => sum + xi, 0); // 1ᵀΣ⁻¹1
  return x.map((xi) => xi / total);
}

// Routed through dot() rather than a hand-rolled reduce so a weights/expectedReturns length
// mismatch throws immediately instead of silently returning NaN or a wrong number.
export function portfolioReturn(weights, expectedReturns) {
  return dot(weights, expectedReturns);
}

// w'Σw, routed through matVec/dot for the same length-mismatch guard as portfolioReturn.
// Floored at 0: for a real covariance matrix this can never be negative, so a tiny negative
// result here is floating-point cancellation from a poorly-conditioned Sigma, not a real
// answer — the same convention frontier.js/tangency.js already apply before taking sqrt.
export function portfolioVariance(weights, covariance) {
  const variance = dot(weights, matVec(covariance, weights));
  return Math.max(variance, 0);
}
