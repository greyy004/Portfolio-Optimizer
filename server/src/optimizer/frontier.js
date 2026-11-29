// FR-03/FR-05: sweeps the constrained solver across risk-aversion to trace the actual
// efficient frontier curve, and looks up a specific point on it for a user's target.

import { minVarianceForRiskAversion } from './constrainedSolver.js';
import { portfolioReturn, portfolioVariance } from './closedForm.js';

// Sweeps lambda (log-spaced, since risk-aversion is a scale, not a linear quantity) and calls
// the constrained solver once per value. Returns points sorted by ascending risk, with
// near-duplicate points collapsed (common at the sweep's extremes, where several lambda values
// converge to the same corner of the simplex).
//
// Default lambdaMin/lambdaMax are derived from Sigma's average variance rather than hardcoded,
// since the "right" range is scale-dependent (docs/optimizer-architecture.md §1.4) — this is a
// heuristic crossover point, not an exact derivation, and may need retuning per basket.
export function traceEfficientFrontier(mu, Sigma, options = {}) {
  const n = mu.length;
  const traceSigma = Sigma.reduce((sum, row, i) => sum + row[i], 0);
  const meanVariance = traceSigma / n;

  // meanVariance feeds the default lambda range below as a denominator. Zero (every asset has
  // exactly zero variance — a flat price series) would make lambdaMin/lambdaMax both Infinity,
  // and Math.pow(Infinity/Infinity, t) is NaN for every swept point: a 40-point "frontier" that
  // is silently all NaN. Assets with genuinely zero variance carry no risk information to trade
  // off against return in the first place, so this is a basket that shouldn't reach this
  // function at all — reject it here rather than let it masquerade as 40 valid answers.
  if (!(meanVariance > 0)) {
    throw new Error(
      'traceEfficientFrontier: Sigma has zero or non-finite average variance — cannot trace a ' +
        'risk/return frontier for assets with no variance at all'
    );
  }

  const {
    numPoints = 40,
    // Empirically checked against known closed-form answers (see the test suite): a narrower
    // range here converges short of the true extremes — e.g. 100/meanVariance looked plausible
    // but actually stopped well short of the true minimum-variance corner on a basic 2-asset
    // case. This wider range reliably reaches both ends across every case tested so far,
    // including a real 12-asset NEPSE basket. Still a heuristic, not an exact derivation.
    lambdaMin = 1e-4 / meanVariance,
    lambdaMax = 1e6 / meanVariance,
    solverOptions,
  } = options;

  const points = [];
  for (let i = 0; i < numPoints; i++) {
    const t = numPoints === 1 ? 0 : i / (numPoints - 1);
    const lambda = lambdaMin * Math.pow(lambdaMax / lambdaMin, t);
    const { weights, converged } = minVarianceForRiskAversion(mu, Sigma, lambda, solverOptions);
    const ret = portfolioReturn(weights, mu);
    const risk = Math.sqrt(Math.max(portfolioVariance(weights, Sigma), 0));
    points.push({ weights, ret, risk, lambda, converged });
  }

  points.sort((a, b) => a.risk - b.risk);

  const deduped = [];
  for (const point of points) {
    const prev = deduped[deduped.length - 1];
    if (prev && Math.abs(point.risk - prev.risk) < 1e-8) continue;
    deduped.push(point);
  }
  return deduped;
}

// Looks up a specific point for a user's target, given the frontier already traced above.
// Needs mu/Sigma (not just the frontier array) because a numeric target gets its weights
// interpolated between two swept points, and risk must then be *recomputed* from those
// interpolated weights rather than interpolated directly — risk is not linear in weights, so
// interpolating it directly would quietly produce a wrong number.
export function recommendAllocation(frontier, mu, Sigma, target) {
  if (frontier.length === 0) throw new Error('recommendAllocation: empty frontier');

  if ('targetReturn' in target) {
    return interpolateByReturn(frontier, mu, Sigma, target.targetReturn);
  }
  if ('riskTolerance' in target) {
    return pickByRiskTolerance(frontier, target.riskTolerance);
  }
  throw new Error('recommendAllocation: target must have targetReturn or riskTolerance');
}

function interpolateByReturn(frontier, mu, Sigma, targetReturn) {
  const first = frontier[0];
  const last = frontier[frontier.length - 1];
  if (targetReturn <= first.ret) return first;
  if (targetReturn >= last.ret) return last;

  let lower = first;
  let upper = last;
  for (let i = 0; i < frontier.length - 1; i++) {
    if (frontier[i].ret <= targetReturn && targetReturn <= frontier[i + 1].ret) {
      lower = frontier[i];
      upper = frontier[i + 1];
      break;
    }
  }

  const span = upper.ret - lower.ret;
  const alpha = span === 0 ? 0 : (targetReturn - lower.ret) / span;
  const weights = lower.weights.map((w, i) => (1 - alpha) * w + alpha * upper.weights[i]);
  const ret = portfolioReturn(weights, mu);
  const risk = Math.sqrt(Math.max(portfolioVariance(weights, Sigma), 0));
  return { weights, ret, risk };
}

// Enum targets map to a percentile along the already-sorted (by risk) frontier array, rather
// than inventing a second numeric scale the user never sees.
function pickByRiskTolerance(frontier, riskTolerance) {
  if (riskTolerance === 'Conservative') return frontier[0];
  if (riskTolerance === 'Aggressive') return frontier[frontier.length - 1];
  if (riskTolerance === 'Balanced') {
    const midRisk = (frontier[0].risk + frontier[frontier.length - 1].risk) / 2;
    let closest = frontier[0];
    let closestDistance = Math.abs(frontier[0].risk - midRisk);
    for (const point of frontier) {
      const distance = Math.abs(point.risk - midRisk);
      if (distance < closestDistance) {
        closest = point;
        closestDistance = distance;
      }
    }
    return closest;
  }
  throw new Error(`pickByRiskTolerance: unknown risk tolerance "${riskTolerance}"`);
}
