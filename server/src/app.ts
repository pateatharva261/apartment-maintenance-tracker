import express from 'express';
import { errorHandler } from './middleware/errorHandler';

const app = express();

app.use(express.json());

app.get('/health', (_request, response) => {
  response.status(200).json({ status: 'ok' });
});

// Register centralized error handling after routes and other middleware.
app.use(errorHandler);

export default app;
