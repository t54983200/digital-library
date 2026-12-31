import { HttpError } from '../utils/errors.js';

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);

  if (error && error.code === 11000) {
    return res.status(409).json({ message: 'That resource already exists.' });
  }

  const status = Number.isInteger(error.status) && error.status >= 400 && error.status < 500
    ? error.status
    : 500;

  if (status >= 500) {
    console.error(`[${req.method} ${req.originalUrl}]`, error);
  }

  const message = status >= 500
    ? 'Something went wrong on our end. Please try again.'
    : error.message || 'Request failed.';

  res.status(status).json({
    message,
    ...(error.details ? { details: error.details } : {}),
  });
}