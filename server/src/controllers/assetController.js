import pool from '../config/db.js';

// Lists the bundled asset universe for the client's selection rail.
export const getAssets = async (req, res) => {
  try {
    const result = await pool.query('SELECT ticker, name, sector FROM assets ORDER BY ticker');
    res.status(200).json({ assets: result.rows });
  } catch (err) {
    console.error('Failed to list assets:', err);
    res.status(503).json({ error: 'Internal server error' });
  }
};
