import { Router } from 'express';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import CartItem from '../models/CartItem.js';
import Booking from '../models/Booking.js';
import Order from '../models/Order.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { publicUser } from '../utils/tokens.js';
import { badRequest, unauthorized } from '../utils/errors.js';
import {
  clearSessionCookie,
  deleteUserRefreshTokens,
  issueSession,
  revokeAllRefreshTokens,
} from '../utils/session.js';

const router = Router();
router.use(requireAuth);

router.get('/profile', asyncHandler(async (req, res) => {
  const [activeBookings, orders, cartItems] = await Promise.all([
    Booking.countDocuments({ user: req.user._id, status: 'active' }),
    Order.countDocuments({ user: req.user._id }),
    CartItem.countDocuments({ user: req.user._id }),
  ]);

  res.json({
    user: publicUser(req.user),
    summary: { activeBookings, orders, cartItems },
  });
}));

router.patch('/profile', asyncHandler(async (req, res) => {
  const { name } = req.body || {};

  if (typeof name !== 'string') throw badRequest('Name is required.');
  const trimmed = name.trim();
  if (trimmed.length < 2 || trimmed.length > 80) {
    throw badRequest('Name must be between 2 and 80 characters.');
  }

  req.user.name = trimmed;
  await req.user.save();

  res.json({ user: publicUser(req.user) });
}));

router.post('/password', asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body || {};

  if (typeof currentPassword !== 'string') throw badRequest('Current password is required.');
  if (typeof newPassword !== 'string') throw badRequest('New password is required.');
  if (newPassword.length < 8) throw badRequest('New password must be at least 8 characters.');
  if (Buffer.byteLength(newPassword, 'utf8') > 72) {
    throw badRequest('New password must be at most 72 bytes.');
  }
  if (currentPassword === newPassword) {
    throw badRequest('New password must be different from the current password.');
  }

  const user = await User.findById(req.user._id).select('+passwordHash');
  if (!user) throw unauthorized('Account not found.');

  const matches = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!matches) throw unauthorized('Current password is incorrect.');

  user.passwordHash = await bcrypt.hash(newPassword, 12);
  user.tokenVersion += 1;
  await user.save();

  // Invalidate every refresh session, then issue a fresh pair for this device.
  await revokeAllRefreshTokens(user._id);
  const { token, user: sessionUser } = await issueSession(user, req, res);

  res.json({
    message: 'Password updated successfully.',
    token,
    user: publicUser(sessionUser),
  });
}));

router.delete('/', asyncHandler(async (req, res) => {
  const { password } = req.body || {};

  if (typeof password !== 'string') throw badRequest('Password is required.');

  const user = await User.findById(req.user._id).select('+passwordHash');
  if (!user) throw unauthorized('Account not found.');

  const matches = await bcrypt.compare(password, user.passwordHash);
  if (!matches) throw unauthorized('Password is incorrect.');

  await CartItem.deleteMany({ user: user._id });
  await Booking.deleteMany({ user: user._id });
  await Order.deleteMany({ user: user._id });
  await deleteUserRefreshTokens(user._id);
  clearSessionCookie(res);
  await User.deleteOne({ _id: user._id });

  res.json({ message: 'Account and all related data deleted.' });
}));

export default router;