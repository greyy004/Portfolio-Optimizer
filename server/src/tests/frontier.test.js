// Integration test against the real database. Requires `npm run migrate && npm run seed` to
// have been run first (see server/src/db/) — this is not a mocked DB, and exercises the whole
// seam: HTTP -> service -> real price_series rows -> the optimizer module -> HTTP response.

import request from 'supertest';
import app from '../../app.js';
import pool from '../config/db.js';

afterAll(() => pool.end());

const VALID_BODY = {
  assetTickers: ['NABIL', 'EBL', 'CHCL', 'AHPC'],
  lookbackWindow: '5Y',
  riskFreeRate: 7,
};

describe('POST /api/frontier/compute — happy path', () => {
  it('computes a real frontier from real price history', async () => {
    const res = await request(app).post('/api/frontier/compute').send(VALID_BODY);

    expect(res.status).toBe(200);
    expect(res.body.assets).toHaveLength(4);
    expect(res.body.frontier.length).toBeGreaterThan(1);
    expect(res.body.meta.assetCount).toBe(4);
    expect(res.body.meta.periodsPerYear).toBeLessThan(252); // NEPSE's own trading calendar
  });

  it('returns a frontier sorted by ascending risk, each point a feasible portfolio', async () => {
    const res = await request(app).post('/api/frontier/compute').send(VALID_BODY);
    const { frontier } = res.body;

    for (let i = 1; i < frontier.length; i++) {
      expect(frontier[i].risk).toBeGreaterThanOrEqual(frontier[i - 1].risk);
    }
    for (const point of frontier) {
      const sum = point.weights.reduce((s, w) => s + w.weight, 0);
      expect(sum).toBeCloseTo(100, 3); // weights are returned as percentages
      for (const w of point.weights) expect(w.weight).toBeGreaterThanOrEqual(-0.001);
    }
  });

  it('includes a tangency portfolio with a Sharpe ratio consistent with its own numbers', async () => {
    const res = await request(app).post('/api/frontier/compute').send(VALID_BODY);
    const { tangency, meta } = res.body;

    const recomputedSharpe = (tangency.ret - meta.riskFreeRate) / tangency.risk;
    expect(tangency.sharpe).toBeCloseTo(recomputedSharpe, 6);
  });

  it('includes a recommended allocation when a target is given, omits it otherwise', async () => {
    const withTarget = await request(app)
      .post('/api/frontier/compute')
      .send({ ...VALID_BODY, target: { riskTolerance: 'Balanced' } });
    expect(withTarget.body.recommended).not.toBeNull();

    const withoutTarget = await request(app).post('/api/frontier/compute').send(VALID_BODY);
    expect(withoutTarget.body.recommended).toBeNull();
  });
});

describe('POST /api/frontier/compute — validation (FR-08)', () => {
  it('rejects fewer than 2 tickers', async () => {
    const res = await request(app)
      .post('/api/frontier/compute')
      .send({ ...VALID_BODY, assetTickers: ['NABIL'] });
    expect(res.status).toBe(400);
  });

  it('rejects an unknown ticker', async () => {
    const res = await request(app)
      .post('/api/frontier/compute')
      .send({ ...VALID_BODY, assetTickers: ['NABIL', 'NOT_A_REAL_TICKER'] });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/NOT_A_REAL_TICKER/);
  });

  it('rejects an invalid lookbackWindow', async () => {
    const res = await request(app)
      .post('/api/frontier/compute')
      .send({ ...VALID_BODY, lookbackWindow: '7Y' });
    expect(res.status).toBe(400);
  });

  it('rejects a non-numeric riskFreeRate', async () => {
    const res = await request(app)
      .post('/api/frontier/compute')
      .send({ ...VALID_BODY, riskFreeRate: 'seven percent' });
    expect(res.status).toBe(400);
  });

  it('rejects a missing request body gracefully', async () => {
    const res = await request(app).post('/api/frontier/compute').send();
    expect(res.status).toBe(400);
  });
});
