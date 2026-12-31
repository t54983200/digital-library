import { Router } from 'express';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import { requireAuth } from '../middleware/auth.js';
import { rateLimit } from '../middleware/rateLimit.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { publicUser } from '../utils/tokens.js';
import { badRequest, conflict, unauthorized } from '../utils/errors.js';
import {
  REFRESH_COOKIE,
  clearSessionCookie,
  issueSession,
  revokeRefreshToken,
  rotateRefreshToken,
} from '../utils/session.js';

const router = Router();
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function validateName(name) {
  if (typeof name !== 'string') throw badRequest('Name is required.');
  const trimmed = name.trim();
  if (trimmed.length < 2 || trimmed.length > 80) {
    throw badRequest('Name must be between 2 and 80 characters.');
  }
  return trimmed;
}

function validateEmail(email) {
  if (typeof email !== 'string') throw badRequest('Email is required.');
  const normalized = email.trim().toLowerCase();
  if (!EMAIL_PATTERN.test(normalized)) throw badRequest('Enter a valid email address.');
  return normalized;
}

function validatePassword(password, { confirm } = {}) {
  if (typeof password !== 'string') throw badRequest('Password is required.');
  if (password.length < 8) throw badRequest('Password must be at least 8 characters.');
  if (Buffer.byteLength(password, 'utf8') > 72) {
    throw badRequest('Password must be at most 72 bytes.');
  }
  if (confirm !== undefined && password !== confirm) {
    throw badRequest('Passwords do not match.');
  }
  return password;
}

router.post('/register', rateLimit({ windowMs: 60 * 60 * 1000, max: 20 }), asyncHandler(async (req, res) => {
  const { name, email, password } = req.body || {};

  const cleanName = validateName(name);
  const cleanEmail = validateEmail(email);
  validatePassword(password);

  const existing = await User.findOne({ email: cleanEmail }).lean();
  if (existing) throw conflict('An account with that email already exists.');

  const passwordHash = await bcrypt.hash(password, 12);
  const user = await User.create({
    name: cleanName,
    email: cleanEmail,
    passwordHash,
  });

  const { token, user: sessionUser } = await issueSession(user, req, res);
  res.status(201).json({
    user: publicUser(sessionUser),
    token,
  });
}));

router.post('/login', rateLimit({ windowMs: 15 * 60 * 1000, max: 12 }), asyncHandler(async (req, res) => {
  const { email, password } = req.body || {};
  const cleanEmail = validateEmail(email);
  validatePassword(password);

  const user = await User.findOne({ email: cleanEmail }).select('+passwordHash');
  if (!user) throw unauthorized('Invalid email or password.');

  const matches = await bcrypt.compare(password, user.passwordHash);
  if (!matches) throw unauthorized('Invalid email or password.');

  const { token, user: sessionUser } = await issueSession(user, req, res);

  res.json({
    user: publicUser(sessionUser),
    token,
  });
}));

router.post('/refresh', rateLimit({ windowMs: 15 * 60 * 1000, max: 60 }), asyncHandler(async (req, res) => {
  const result = await rotateRefreshToken(req, res);
  if (!result) throw unauthorized('Session expired. Please log in again.');
  res.json({ user: publicUser(result.user), token: result.token });
}));

router.post('/logout', asyncHandler(async (req, res) => {
  const rawToken = req.cookies?.[REFRESH_COOKIE];
  if (rawToken) await revokeRefreshToken(rawToken);
  clearSessionCookie(res);
  res.status(204).end();
}));

router.get('/me', requireAuth, asyncHandler(async (req, res) => {
  res.json({ user: publicUser(req.user) });
}));

export default router;