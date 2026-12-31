import crypto from 'node:crypto';
import RefreshToken from '../models/RefreshToken.js';
import { config } from '../config.js';
import { signToken } from './tokens.js';

export const REFRESH_COOKIE = 'refresh_token';

const cookieBaseOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict',
  path: '/auth',
};

function cookieOptions() {
  return { ...cookieBaseOptions, maxAge: config.refreshTokenExpiresInMs };
}

export function hashRefreshToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function clearRefreshCookie(res) {
  res.clearCookie(REFRESH_COOKIE, cookieBaseOptions);
}

async function createRefreshRecord(userId, req, rawToken) {
  return RefreshToken.create({
    tokenHash: hashRefreshToken(rawToken),
    user: userId,
    expiresAt: new Date(Date.now() + config.refreshTokenExpiresInMs),
    userAgent: String(req.get('user-agent') || '').slice(0, 255),
    ip: String(req.ip || '').slice(0, 64),
  });
}

export async function issueSession(user, req, res) {
  const rawToken = crypto.randomBytes(40).toString('base64url');
  await createRefreshRecord(user._id, req, rawToken);
  res.cookie(REFRESH_COOKIE, rawToken, cookieOptions());
  return { token: signToken(user), user };
}

export async function rotateRefreshToken(req, res) {
  const rawToken = req.cookies?.[REFRESH_COOKIE];
  if (!rawToken) return null;

  const now = new Date();
  const current = await RefreshToken.findOne({
    tokenHash: hashRefreshToken(rawToken),
    revokedAt: null,
    expiresAt: { $gt: now },
  }).populate('user');

  if (!current?.user) {
    clearRefreshCookie(res);
    return null;
  }

  const revoked = await RefreshToken.findOneAndUpdate(
    { _id: current._id, revokedAt: null, expiresAt: { $gt: now } },
    { $set: { revokedAt: now } },
    { returnDocument: 'after' }
  );

  if (!revoked) {
    clearRefreshCookie(res);
    return null;
  }

  const nextRawToken = crypto.randomBytes(40).toString('base64url');
  await createRefreshRecord(current.user._id, req, nextRawToken);
  res.cookie(REFRESH_COOKIE, nextRawToken, cookieOptions());

  return { token: signToken(current.user), user: current.user };
}

export async function revokeRefreshToken(rawToken) {
  if (!rawToken) return;
  await RefreshToken.updateOne(
    { tokenHash: hashRefreshToken(rawToken), revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
}

export async function revokeAllRefreshTokens(userId) {
  await RefreshToken.updateMany(
    { user: userId, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
}

export async function deleteUserRefreshTokens(userId) {
  await RefreshToken.deleteMany({ user: userId });
}

export function clearSessionCookie(res) {
  clearRefreshCookie(res);
}