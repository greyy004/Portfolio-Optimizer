import pool from '../config/db.js';

// Reports basic liveness without touching the database.
export const getHealth = (req, res) => {
  res.status(200).json({ status: 'ok' });
};

// Reports liveness plus a real database round-trip, so failures aren't hidden behind a generic 200.
export const getDbHealth = async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.status(200).json({ status: 'ok', database: 'reachable' });
  } catch (err) {
    console.error('Database health check failed:', err);
    res.status(503).json({ status: 'error', database: 'unreachable' });
  }
};
