// One-time data load: reads the curated NEPSE basket from the raw dataset CSVs and writes it
// into assets/price_series. Loads each ticker's *full* available history (back to whenever that
// ticker starts, through 2022-07-08) — lookback trimming (1Y/3Y/5Y/10Y) happens at query time
// in the service layer, not here. Safe to re-run: every write is an upsert.

import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import pool from '../config/db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATASET_DIR = path.join(__dirname, '../../../dataset');

// The curated basket from docs/explainers/05-your-nepse-dataset.md: diversified across
// sectors, picked for having the longest, cleanest price history among candidates in each
// sector. Deliberately not the full 588-ticker universe — debentures, promoter shares, and
// mutual funds are excluded (see that doc for why).
const BASKET_TICKERS = [
  'NABIL', 'EBL', 'CHCL', 'AHPC', 'MNBBL', 'ICFC', 'HDL', 'SICL', 'SIC', 'NLIC', 'OHL', 'CIT',
];

function parseCsvLine(line) {
  // Handles the one place this dataset quotes a field (thousands-separated numbers in
  // companies_with_details.csv); the per-ticker price files never need this.
  const out = [];
  let cur = '';
  let inQuotes = false;
  for (const ch of line) {
    if (ch === '"') inQuotes = !inQuotes;
    else if (ch === ',' && !inQuotes) {
      out.push(cur);
      cur = '';
    } else cur += ch;
  }
  out.push(cur);
  return out;
}

function loadCompanyDetails() {
  const lines = fs
    .readFileSync(path.join(DATASET_DIR, 'companies_with_details.csv'), 'utf8')
    .split(/\r?\n/)
    .filter(Boolean);
  const byTicker = new Map();
  for (const line of lines.slice(1)) {
    const [, name, ticker, sector] = parseCsvLine(line);
    byTicker.set(ticker.trim(), { name, sector });
  }
  return byTicker;
}

function loadPriceSeries(ticker) {
  const filePath = path.join(DATASET_DIR, 'By_Stock', 'By_Stock', `${ticker}.csv`);
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/).filter(Boolean);
  const rows = [];
  for (const line of lines.slice(1)) {
    const cols = line.split(',');
    const date = cols[0];
    const closePrice = parseFloat(cols[4]);
    // Same data-quality filter validated in docs/explainers/05-your-nepse-dataset.md: a
    // closing price of 0 is a bad export row, not a real trading halt.
    if (!Number.isFinite(closePrice) || closePrice <= 0) continue;
    rows.push({ date, closePrice });
  }
  return rows;
}

async function seed() {
  const companyDetails = loadCompanyDetails();

  for (const ticker of BASKET_TICKERS) {
    const details = companyDetails.get(ticker);
    if (!details) {
      throw new Error(`seed: no entry for ticker "${ticker}" in companies_with_details.csv`);
    }

    const assetResult = await pool.query(
      `INSERT INTO assets (ticker, name, sector) VALUES ($1, $2, $3)
       ON CONFLICT (ticker) DO UPDATE SET name = EXCLUDED.name, sector = EXCLUDED.sector
       RETURNING id`,
      [ticker, details.name, details.sector]
    );
    const assetId = assetResult.rows[0].id;

    const priceRows = loadPriceSeries(ticker);

    // Batched multi-row insert rather than one round trip per row — thousands of rows per
    // ticker otherwise takes long enough to notice.
    const BATCH_SIZE = 500;
    let written = 0;
    for (let i = 0; i < priceRows.length; i += BATCH_SIZE) {
      const batch = priceRows.slice(i, i + BATCH_SIZE);
      const values = [];
      const params = [];
      batch.forEach(({ date, closePrice }, j) => {
        const base = j * 3;
        values.push(`($${base + 1}, $${base + 2}, $${base + 3})`);
        params.push(assetId, date, closePrice);
      });
      await pool.query(
        `INSERT INTO price_series (asset_id, price_date, close_price)
         VALUES ${values.join(', ')}
         ON CONFLICT (asset_id, price_date) DO NOTHING`,
        params
      );
      written += batch.length;
    }
    console.log(`${ticker}: asset id ${assetId}, ${written} price rows processed`);
  }
}

seed()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
