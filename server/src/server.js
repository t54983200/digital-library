import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import mongoose from 'mongoose';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from './config.js';
import authRoutes from './routes/auth.js';
import bookRoutes from './routes/books.js';
import cartRoutes from './routes/cart.js';
import bookingRoutes from './routes/bookings.js';
import orderRoutes from './routes/orders.js';
import accountRoutes from './routes/account.js';
import { errorHandler } from './middleware/error.js';

const app = express();
const isProduction = process.env.NODE_ENV === 'production';
const allowedOrigins = config.corsOrigin
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);
const allowCredentials = !allowedOrigins.includes('*');

app.disable('x-powered-by');

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'"],
      imgSrc: ["'self'", "https://books.google.com", "https://*.googleusercontent.com"],
      fontSrc: ["'self'"],
      connectSrc: ["'self'"],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      frameAncestors: ["'none'"],
      formAction: ["'self'"],
      'upgrade-insecure-requests': isProduction ? [] : null,
    },
  },
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  hsts: isProduction ? { maxAge: 15552000, includeSubDomains: true } : false,
  hidePoweredBy: true,
}));

app.use(cors({
  origin: allowCredentials ? allowedOrigins : (allowedOrigins.includes('*') ? '*' : allowedOrigins),
  credentials: allowCredentials,
  methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key'],
}));

app.use(cookieParser());
app.use(express.json({ limit: '1mb' }));

const noStorePrefixes = ['/auth', '/account', '/cart', '/bookings', '/orders'];
app.use((req, res, next) => {
  if (noStorePrefixes.some((prefix) => req.path === prefix || req.path.startsWith(`${prefix}/`))) {
    res.set('Cache-Control', 'no-store');
    res.set('Vary', 'Authorization, Cookie');
  }
  next();
});

app.get('/health', (req, res) => {
  const ready = mongoose.connection.readyState === 1;
  res.status(ready ? 200 : 503).json({
    status: ready ? 'ok' : 'degraded',
    database: ready ? mongoose.connection.db?.databaseName : 'not connected',
    uptimeSeconds: Math.round(process.uptime()),
  });
});

app.use('/auth', authRoutes);
app.use('/books', bookRoutes);
app.use('/cart', cartRoutes);
app.use('/bookings', bookingRoutes);
app.use('/orders', orderRoutes);
app.use('/account', accountRoutes);

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientDist = path.resolve(__dirname, '../../client/dist');

if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist, { index: false }));
  app.get('*', (req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'));
  });
  console.log(`Serving client build from ${clientDist}`);
}

app.use(errorHandler);

async function start() {
  try {
    await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 10000 });
    console.log(`MongoDB connected: ${mongoose.connection.name}`);

    app.listen(config.port, () => {
      console.log(`API listening on http://localhost:${config.port}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error.message);
    process.exit(1);
  }
}

const shutdown = (signal) => {
  console.log(`\n${signal} received. Shutting down...`);
  mongoose.connection.close().finally(() => process.exit(0));
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

start();