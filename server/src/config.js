import 'dotenv/config';

function withFallback(name, fallback) {
  const value = process.env[name];
  if (value === undefined || value === '') return fallback;
  return value;
}

function required(name, minLength = 1) {
  const value = process.env[name];
  if (!value || value.length < minLength) {
    throw new Error(`${name} must be set to at least ${minLength} characters.`);
  }
  return value;
}

function requiredSecret(name) {
  const value = required(name, 32);
  if (value === 'dev-only-secret-change-me-0123456789') {
    throw new Error(`${name} is the known development default; set a unique secret.`);
  }
  return value;
}

const configuredRefreshDays = Number(withFallback('REFRESH_TOKEN_DAYS', 30));
const refreshTokenDays = Number.isFinite(configuredRefreshDays) && configuredRefreshDays > 0
  ? configuredRefreshDays
  : 30;

export const config = {
  port: Number(withFallback('PORT', 5000)),
  mongoUri: withFallback('MONGODB_URI', 'mongodb://127.0.0.1:27017/digital_library'),
  jwtSecret: requiredSecret('JWT_SECRET'),
  jwtExpiresIn: withFallback('JWT_EXPIRES_IN', '15m'),
  refreshTokenDays,
  refreshTokenExpiresInMs: refreshTokenDays * 24 * 60 * 60 * 1000,
  corsOrigin: withFallback('CLIENT_ORIGIN', 'http://localhost:5173'),
  googleBooksApiKey: process.env.GOOGLE_BOOKS_API_KEY || '',
  googleBooksTimeoutMs: Number(withFallback('GOOGLE_BOOKS_TIMEOUT_MS', 8000)),
  loanDays: Number(withFallback('LOAN_DAYS', 14)),
};