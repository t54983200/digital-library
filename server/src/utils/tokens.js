import jwt from 'jsonwebtoken';
import { config } from '../config.js';

export function signToken(user) {
  return jwt.sign(
    { sub: user._id.toString(), tv: user.tokenVersion ?? 0 },
    config.jwtSecret,
    {
      expiresIn: config.jwtExpiresIn,
      algorithm: 'HS256',
      issuer: 'libra-api',
      audience: 'libra-web',
    }
  );
}

export function publicUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    memberSince: user.createdAt,
  };
}