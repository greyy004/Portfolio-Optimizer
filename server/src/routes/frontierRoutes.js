import express from 'express';
import { postComputeFrontier } from '../controllers/frontierController.js';

const router = express.Router();

router.post('/compute', postComputeFrontier);

export default router;
