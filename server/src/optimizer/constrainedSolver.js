// The core algorithmic contribution (FR-03) — the long-only constrained solver. See
// docs/optimizer-architecture.md §1.4 for why risk-aversion (λ) sweep + plain simplex
// projection was chosen over active-set or the critical-line algorithm.

import { matVec, dot } from './linalg.js';

// Euclidean projection onto the probability simplex {w : w >= 0, sum(w) = 1}.
// Standard O(n log n) sort-based algorithm (Michelot 1986 / Duchi et al. 2008).
//
// Idea: sort descending, find the largest prefix length k for which subtracting a single
// threshold tau (computed from that prefix) from every entry in the prefix would still leave
// the k-th entry positive. Subtract that tau from every original entry and clip negatives to 0.
export function projectOntoSimplex(v) {
  const n = v.length;
  const sorted = v.slice().sort((a, b) => b - a);

  let cumulativeSum = 0;
  let tau = 0;
  for (let k = 1; k <= n; k++) {
    cumulativeSum += sorted[k - 1];
    const candidateTau = (cumulativeSum - 1) / k;
    if (sorted[k - 1] - candidateTau > 0) {
      tau = candidateTau; // this k is valid; keep scanning for a larger valid k
    }
  }

  return v.map((vi) => Math.max(vi - tau, 0));
}

// Solves, for a given risk-aversion coefficient lambda >= 0:
//   maximize   w'mu - (lambda/2)*w'*Sigma*w
//   subject to sum(w) = 1, w_i >= 0
//
// via projected gradient ascent: take an unconstrained ascent step, then project back onto
// the simplex. The gradient is exact (mu - lambda*Sigma*w), so no numerical differentiation.
//
// Default step size: for this objective, the gradient's Lipschitz constant is bounded by
// lambda * trace(Sigma) (trace upper-bounds the largest eigenvalue of a PSD matrix). Using a
// step size at or below 1/L guarantees the iterates don't overshoot and diverge — this is a
// standard result for projected gradient methods on a concave quadratic, not a tuned heuristic.
export function minVarianceForRiskAversion(mu, Sigma, lambda, options = {}) {
  const { maxIterations = 5000, tolerance = 1e-9, stepSize } = options;
  const n = mu.length;

  const traceSigma = Sigma.reduce((sum, row, i) => sum + row[i], 0);
  const step = stepSize ?? 1 / (lambda * traceSigma + 1e-6);

  let w = new Array(n).fill(1 / n); // uniform portfolio: already feasible, a neutral start
  let converged = false;
  let iterations = 0;

  for (; iterations < maxIterations; iterations++) {
    const sigmaW = matVec(Sigma, w);
    const gradient = mu.map((mui, i) => mui - lambda * sigmaW[i]);
    const candidate = w.map((wi, i) => wi + step * gradient[i]);
    const next = projectOntoSimplex(candidate);

    const diff = next.map((wi, i) => wi - w[i]);
    const moved = Math.sqrt(dot(diff, diff));
    w = next;

    if (moved < tolerance) {
      converged = true;
      iterations += 1;
      break;
    }
  }

  return { weights: w, iterations, converged };
}
