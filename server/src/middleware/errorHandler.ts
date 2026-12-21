import mongoose from 'mongoose';
import type { ErrorRequestHandler } from 'express';

export const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
  if (error instanceof mongoose.Error.ValidationError) {
    response.status(400).json({
      error: 'Validation failed',
      details: Object.values(error.errors).map((validationError) => validationError.message),
    });
    return;
  }

  if (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 11000
  ) {
    response.status(409).json({ error: 'A record with those values already exists.' });
    return;
  }

  console.error(error);
  response.status(500).json({ error: 'Internal server error' });
};
