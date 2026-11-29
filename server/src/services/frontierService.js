// The Express <-> optimizer seam (docs/optimizer-architecture.md §3.3). Owns: parsing/validating
// the request, resolving tickers to price history, aligning dates, and shaping the response.
// Never does any of the actual math itself — that's entirely delegated to server/src/optimizer/.

import pool from '../config/db.js';
import { computeReturns, capExtremeReturns } from '../optimizer/returns.js';
import { expectedReturns, covarianceMatrix } from '../optimizer/statistics.js';
import { traceEfficientFrontier, recommendAllocation } from '../optimizer/frontier.js';
import { computeTangencyPortfolio } from '../optimizer/tangency.js';

export class ValidationError extends Error {}

const LOOKBACK_YEARS = { '1Y': 1, '3Y': 3, '5Y': 5, '10Y': 10 };

// Raw NEPSE data isn't corporate-action adjusted (see docs/explainers/05-your-nepse-dataset.md).
// Same threshold validated there.
const EXTREME_RETURN_THRESHOLD = 0.2;

const MIN_OVERLAPPING_TRADING_DAYS = 30;

export async function computeFrontierForRequest({ assetTickers, lookbackWindow, riskFreeRate, target }) {
  validateRequest({ assetTickers, lookbackWindow, riskFreeRate });

  const assets = await resolveAssets(assetTickers);
  const { priceMatrix, periodsPerYear, observedTradingDays } = await loadAlignedPrices(
    assets,
    LOOKBACK_YEARS[lookbackWindow]
  );

  const rawReturns = computeReturns(priceMatrix);
  const returns = capExtremeReturns(rawReturns, EXTREME_RETURN_THRESHOLD);
  const mu = expectedReturns(returns, periodsPerYear);
  const Sigma = covarianceMatrix(returns, periodsPerYear);

  const frontier = traceEfficientFrontier(mu, Sigma);
  const riskFreeRateFraction = riskFreeRate / 100;
  const tangency = computeTangencyPortfolio(mu, Sigma, riskFreeRateFraction, frontier);
  const recommended = target ? recommendAllocation(frontier, mu, Sigma, toFraction(target)) : null;

  const toWeights = (weights) => assets.map((a, i) => ({ ticker: a.ticker, weight: weights[i] * 100 }));

  return {
    assets: assets.map((a, i) => ({
      ticker: a.ticker,
      name: a.name,
      sector: a.sector,
      expectedReturn: mu[i] * 100,
      risk: Math.sqrt(Sigma[i][i]) * 100,
    })),
    frontier: frontier.map((p) => ({
      ret: p.ret * 100,
      risk: p.risk * 100,
      weights: toWeights(p.weights),
    })),
    tangency: {
      ret: tangency.ret * 100,
      risk: tangency.risk * 100,
      sharpe: tangency.sharpe,
      weights: toWeights(tangency.weights),
    },
    recommended: recommended
      ? { ret: recommended.ret * 100, risk: recommended.risk * 100, weights: toWeights(recommended.weights) }
      : null,
    meta: {
      lookbackWindow,
      riskFreeRate,
      assetCount: assets.length,
      periodsPerYear,
      observedTradingDays,
    },
  };
}

function toFraction(target) {
  if ('targetReturn' in target) return { targetReturn: target.targetReturn / 100 };
  return target;
}

function validateRequest({ assetTickers, lookbackWindow, riskFreeRate }) {
  if (!Array.isArray(assetTickers) || assetTickers.length < 2) {
    throw new ValidationError('assetTickers must be an array of at least 2 tickers');
  }
  if (!(lookbackWindow in LOOKBACK_YEARS)) {
    throw new ValidationError(`lookbackWindow must be one of ${Object.keys(LOOKBACK_YEARS).join(', ')}`);
  }
  if (typeof riskFreeRate !== 'number' || !Number.isFinite(riskFreeRate)) {
    throw new ValidationError('riskFreeRate must be a number');
  }
}

async function resolveAssets(assetTickers) {
  const result = await pool.query('SELECT id, ticker, name, sector FROM assets WHERE ticker = ANY($1)', [
    assetTickers,
  ]);
  const byTicker = new Map(result.rows.map((row) => [row.ticker, row]));
  const missing = assetTickers.filter((t) => !byTicker.has(t));
  if (missing.length > 0) {
    throw new ValidationError(`unknown ticker(s): ${missing.join(', ')}`);
  }
  // Preserve the order the caller asked for, not whatever order Postgres happened to return.
  return assetTickers.map((t) => byTicker.get(t));
}

async function loadAlignedPrices(assets, lookbackYears) {
  const assetIds = assets.map((a) => a.id);

  const maxDateResult = await pool.query('SELECT max(price_date) AS max_date FROM price_series WHERE asset_id = ANY($1)', [
    assetIds,
  ]);
  const maxDate = maxDateResult.rows[0].max_date;
  if (!maxDate) {
    throw new ValidationError('no price history for the selected assets');
  }
  const cutoff = new Date(maxDate);
  cutoff.setFullYear(cutoff.getFullYear() - lookbackYears);

  const priceRows = await pool.query(
    `SELECT asset_id, to_char(price_date, 'YYYY-MM-DD') AS date, close_price
     FROM price_series
     WHERE asset_id = ANY($1) AND price_date > $2
     ORDER BY price_date ASC`,
    [assetIds, cutoff.toISOString().slice(0, 10)]
  );

  const seriesByAsset = new Map(assetIds.map((id) => [id, new Map()]));
  for (const row of priceRows.rows) {
    seriesByAsset.get(row.asset_id).set(row.date, Number(row.close_price));
  }

  // Align on common dates: a date only counts if every chosen asset traded on it.
  let commonDates = null;
  for (const id of assetIds) {
    const dates = new Set(seriesByAsset.get(id).keys());
    commonDates = commonDates === null ? dates : new Set([...commonDates].filter((d) => dates.has(d)));
  }
  const sortedDates = [...commonDates].sort();

  if (sortedDates.length < MIN_OVERLAPPING_TRADING_DAYS) {
    throw new ValidationError(
      'not enough overlapping trading history for the selected assets and lookback window'
    );
  }

  const periodsPerYear =
    sortedDates.length / new Set(sortedDates.map((d) => d.slice(0, 4))).size;
  const priceMatrix = sortedDates.map((date) => assetIds.map((id) => seriesByAsset.get(id).get(date)));

  return { priceMatrix, periodsPerYear, observedTradingDays: sortedDates.length };
}
