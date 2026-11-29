import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import healthRoutes from './src/routes/healthRoutes.js';
import assetRoutes from './src/routes/assetRoutes.js';
import frontierRoutes from './src/routes/frontierRoutes.js';

const app = express();

app.use(helmet());
app.use(cors());
app.use(morgan('dev'));
app.use(express.json());

app.use('/api/health', healthRoutes);
app.use('/api/assets', assetRoutes);
app.use('/api/frontier', frontierRoutes);

// Root route for basic testing.
app.get('/', (req, res) => {
  res.send('Welcome to the Secluva ^_^');
});

// 404 fallback for unmatched routes.
app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// Centralized error handler — catches anything thrown or passed to next() in route handlers.
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

export default app;
