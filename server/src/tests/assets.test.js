// Integration test against the real database. Requires `npm run migrate && npm run seed` to
// have been run first (see server/src/db/) — this is not a mocked DB.

import request from 'supertest';
import app from '../../app.js';
import pool from '../config/db.js';

afterAll(() => pool.end());

describe('GET /api/assets', () => {
  it('returns the seeded basket', async () => {
    const res = await request(app).get('/api/assets');

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.assets)).toBe(true);
    expect(res.body.assets.length).toBeGreaterThanOrEqual(12);

    const tickers = res.body.assets.map((a) => a.ticker);
    expect(tickers).toContain('NABIL');
    expect(tickers).toContain('HDL');

    for (const asset of res.body.assets) {
      expect(typeof asset.ticker).toBe('string');
      expect(typeof asset.name).toBe('string');
      expect(typeof asset.sector).toBe('string');
    }
  });
});
