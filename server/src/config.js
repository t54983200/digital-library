import 'dotenv/config';

function withFallback(name, fallback) {
  const value = process.env[name];
  if (value === undefined || value === '') return fallback;
  return value;
}

export const config = {
  port: Number(withFallback('PORT', 5000)),
  mongoUri: withFallback('MONGODB_URI', 'mongodb://127.0.0.1:27017/digital_library'),
  jwtSecret: withFallback('JWT_SECRET', 'dev-only-secret-change-me-0123456789'),
  jwtExpiresIn: withFallback('JWT_EXPIRES_IN', '7d'),
  corsOrigin: withFallback('CLIENT_ORIGIN', 'http://localhost:5173'),
  googleBooksApiKey: process.env.GOOGLE_BOOKS_API_KEY || '',
  googleBooksTimeoutMs: Number(withFallback('GOOGLE_BOOKS_TIMEOUT_MS', 8000)),
  loanDays: Number(withFallback('LOAN_DAYS', 14)),
};