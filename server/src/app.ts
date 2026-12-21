import express from 'express';
import complaintRoutes from './routes/complaintRoutes';
import flatRoutes from './routes/flatRoutes';
import paymentRoutes from './routes/paymentRoutes';
import { errorHandler } from './middleware/errorHandler';

import authRoutes from './routes/authRoutes';
import ownerRoutes from './routes/ownerRoutes';
import buildingRoutes from './routes/buildingRoutes';
import { requireAuth, requireRole } from './middleware/auth';
import { clientUrl } from './config/auth';

const app = express();

app.use((request, response, next) => {
  response.setHeader('Access-Control-Allow-Origin', clientUrl);
  response.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  response.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (request.method === 'OPTIONS') {
    response.sendStatus(204);
    return;
  }

  next();
});

app.use(express.json({ limit: '768kb' }));
app.use('/api', (_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});

app.get('/health', (_request, response) => {
  response.status(200).json({ status: 'ok' });
});

app.use('/api/auth', authRoutes);
app.use('/api', requireAuth);
app.use('/api/owner', requireRole('owner'), ownerRoutes);
app.use('/api', requireRole('manager'), buildingRoutes);
app.use('/api/flats', flatRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/complaints', complaintRoutes);

// Register centralized error handling after routes and other middleware.
app.use(errorHandler);

export default app;
