import express from 'express';
import app from './app';
import { connectDatabase } from './config/db';

const handler = express();
app.set('trust proxy', 1);

// Share the initial connection between concurrent requests on a warm instance.
let ready: Promise<void> | undefined;
handler.use(async (_req, res, next) => {
  try {
    ready ??= connectDatabase();
    await ready;
    next();
  } catch (error) {
    ready = undefined;
    // Driver messages can contain connection details. Only log error codes.
    const failure = error as {
      name?: string;
      code?: string | number;
      reason?: { servers?: Map<string, { error?: { cause?: { code?: string } } }> };
    };
    const servers = failure.reason?.servers;
    const codes = servers ? Array.from(servers.values(), (server) => server.error?.cause?.code) : [];
    console.error('Haven MongoDB connection failed', failure.name, failure.code, ...new Set(codes));
    res.status(503).json({ error: 'Database unavailable. Please try again.' });
  }
});
handler.use(app);
export default handler;
