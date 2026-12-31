import { Router } from 'express';
import mongoose from 'mongoose';
import Order from '../models/Order.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { badRequest, notFound } from '../utils/errors.js';
import { serializeOrder } from '../utils/book.js';

const router = Router();
router.use(requireAuth);

router.get('/mine', asyncHandler(async (req, res) => {
  const orders = await Order.find({ user: req.user._id })
    .sort({ placedAt: -1 })
    .lean();

  res.json({ orders: orders.map((order) => serializeOrder(order)) });
}));

router.get('/:id', asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) throw badRequest('A valid order ID is required.');

  const order = await Order.findOne({ _id: id, user: req.user._id }).lean();
  if (!order) throw notFound('Order not found.');

  res.json({ order: serializeOrder(order) });
}));

export default router;