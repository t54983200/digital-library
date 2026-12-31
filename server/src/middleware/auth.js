import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import User from '../models/User.js';
import { unauthorized } from '../utils/errors.js';

export async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const [scheme, token] = header.split(' ');

    if (scheme !== 'Bearer' || !token) throw unauthorized();

    let payload;
    try {
      payload = jwt.verify(token, config.jwtSecret, {
        algorithms: ['HS256'],
        issuer: 'libra-api',
        audience: 'libra-web',
      });
    } catch {
      throw unauthorized('Invalid or expired session. Please log in again.');
    }

    const user = await User.findById(payload.sub);
    if (!user) throw unauthorized('Account no longer exists. Please log in again.');

    if ((user.tokenVersion ?? 0) !== Number(payload.tv ?? 0)) {
      throw unauthorized('Session expired. Please log in again.');
    }

    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
}