import { ApiError } from './handler';
import mongoose from 'mongoose';
import type { ErrorRequestHandler } from 'express';

export const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
  if (error instanceof ApiError) {
    response.status(error.status).json({ error: error.message });
    return;
  }
  if (error instanceof mongoose.Error.CastError || error?.type === 'entity.parse.failed') {
    response.status(400).json({ error: 'Invalid request.' });
    return;
  }
  if (error?.type === 'entity.too.large') {
    response.status(413).json({ error: 'Attachment too large.' });
    return;
  }
  if (error instanceof mongoose.Error.ValidationError) {
    response.status(400).json({
      error: 'Validation failed',
      details: Object.values(error.errors).map((validationError) => validationError.message),
    });
    return;
  }

  if (typeof error === 'object' && error !== null && 'code' in error && error.code === 11000) {
    response.status(409).json({ error: 'A record with those values already exists.' });
    return;
  }

  console.error('Unhandled request error', error instanceof Error ? error.name : 'Unknown error');
  response.status(500).json({ error: 'Internal server error' });
};
