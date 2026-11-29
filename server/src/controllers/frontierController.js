import { computeFrontierForRequest, ValidationError } from '../services/frontierService.js';

// Computes an ad-hoc efficient frontier. Deliberately public, no auth required — guests can
// compute without an account (FR-13); only saving a scenario is auth-gated.
export const postComputeFrontier = async (req, res) => {
  try {
    const { assetTickers, lookbackWindow, riskFreeRate, target } = req.body ?? {};
    const result = await computeFrontierForRequest({ assetTickers, lookbackWindow, riskFreeRate, target });
    res.status(200).json(result);
  } catch (err) {
    if (err instanceof ValidationError) {
      return res.status(400).json({ error: err.message });
    }
    console.error('Frontier compute failed:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
};
