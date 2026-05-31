import mongoose from 'mongoose';
import { ZodError } from 'zod';
import { AppError } from '../utils/AppError.js';

export function notFound(req, _res, next) {
  next(new AppError(404, 'NOT_FOUND', `Route ${req.method} ${req.originalUrl} not found`));
}

export function errorHandler(error, _req, res, _next) {
  if (error instanceof ZodError) {
    return res.status(400).json({
      status: 400,
      code: 'VALIDATION_ERROR',
      message: error.errors.map((issue) => issue.message).join('; '),
      details: error.flatten()
    });
  }

  if (error instanceof mongoose.Error.CastError) {
    return res.status(400).json({
      status: 400,
      code: 'INVALID_ID',
      message: `${error.path} must be a valid id`
    });
  }

  if (error?.code === 11000) {
    return res.status(409).json({
      status: 409,
      code: 'DUPLICATE_RESOURCE',
      message: 'A resource with the same unique field already exists'
    });
  }

  const status = error.status || 500;
  res.status(status).json({
    status,
    code: error.code || 'INTERNAL_SERVER_ERROR',
    message: error.message || 'Unexpected server error',
    ...(error.details ? { details: error.details } : {})
  });
}
