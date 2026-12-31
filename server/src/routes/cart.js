import { Router } from 'express';
import mongoose from 'mongoose';
import crypto from 'node:crypto';
import CartItem from '../models/CartItem.js';
import CheckoutLock from '../models/CheckoutLock.js';
import Order from '../models/Order.js';
import Book from '../models/Book.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { badRequest, conflict, notFound } from '../utils/errors.js';
import { serializeBook, serializeOrder, round2 } from '../utils/book.js';

const router = Router();
router.use(requireAuth);

async function buildCart(userId) {
  const items = await CartItem.find({ user: userId }).populate('book').lean();

  const serialized = items.map((item) => {
    if (!item.book) return null;
    const book = serializeBook(item.book);
    return {
      id: item._id.toString(),
      bookId: book.id,
      quantity: item.quantity,
      addedAt: item.addedAt,
      book,
      lineTotal: round2(book.priceAmount * item.quantity),
    };
  }).filter(Boolean);

  const subtotal = round2(serialized.reduce((sum, item) => sum + item.lineTotal, 0));

  return {
    items: serialized,
    itemCount: serialized.reduce((sum, item) => sum + item.quantity, 0),
    subtotal,
    shippingFee: 0,
    total: round2(subtotal),
    currency: 'USD',
  };
}

router.get('/', asyncHandler(async (req, res) => {
  res.json(await buildCart(req.user._id));
}));

function cartFingerprint(items) {
  const canonical = items
    .filter((item) => item.book?._id)
    .map((item) => `${item.book._id.toString()}:${item.quantity}`)
    .sort();
  return crypto.createHash('sha256').update(canonical.join('|')).digest('hex');
}

async function acquireCheckoutLock(userId) {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 15000);
  try {
    const lock = await CheckoutLock.findOneAndUpdate(
      {
        user: userId,
        $or: [{ expiresAt: { $lt: now } }, { expiresAt: { $exists: false } }],
      },
      { $set: { expiresAt }, $setOnInsert: { user: userId } },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
    );
    return lock;
  } catch (err) {
    if (err?.code === 11000) return null;
    throw err;
  }
}

let transactionsSupported;
async function supportsTransactions() {
  if (transactionsSupported !== undefined) return transactionsSupported;
  try {
    const hello = await mongoose.connection.db.admin().command({ hello: 1 });
    transactionsSupported = Boolean(hello.setName) || hello.msg === 'isdbgrid';
  } catch {
    transactionsSupported = false;
  }
  return transactionsSupported;
}

router.post('/items', asyncHandler(async (req, res) => {
  const { bookId, quantity = 1 } = req.body || {};

  if (!mongoose.Types.ObjectId.isValid(bookId)) throw badRequest('A valid book ID is required.');

  const parsedQuantity = Number.parseInt(quantity, 10);
  if (!Number.isInteger(parsedQuantity) || parsedQuantity < 1 || parsedQuantity > 10) {
    throw badRequest('Quantity must be between 1 and 10.');
  }

  const book = await Book.findById(bookId).lean();
  if (!book) throw notFound('Book not found.');

  const existing = await CartItem.findOne({ user: req.user._id, book: book._id });

  if (existing) {
    existing.quantity = Math.min(10, existing.quantity + parsedQuantity);
    await existing.save();
  } else {
    await CartItem.create({
      user: req.user._id,
      book: book._id,
      quantity: parsedQuantity,
    });
  }

  res.json(await buildCart(req.user._id));
}));

router.patch('/items/:bookId', asyncHandler(async (req, res) => {
  const { bookId } = req.params;
  const { quantity } = req.body || {};

  if (!mongoose.Types.ObjectId.isValid(bookId)) throw badRequest('A valid book ID is required.');

  const parsedQuantity = Number.parseInt(quantity, 10);
  if (!Number.isInteger(parsedQuantity) || parsedQuantity < 0 || parsedQuantity > 10) {
    throw badRequest('Quantity must be between 0 and 10. Use 0 or remove to delete an item.');
  }

  const existing = await CartItem.findOne({
    user: req.user._id,
    book: bookId,
  });

  if (!existing) throw notFound('This book is not in your cart.');

  if (parsedQuantity === 0) {
    await existing.deleteOne();
  } else {
    existing.quantity = parsedQuantity;
    await existing.save();
  }

  res.json(await buildCart(req.user._id));
}));

router.delete('/items/:bookId', asyncHandler(async (req, res) => {
  const { bookId } = req.params;

  if (!mongoose.Types.ObjectId.isValid(bookId)) throw badRequest('A valid book ID is required.');

  await CartItem.deleteOne({ user: req.user._id, book: bookId });
  res.json(await buildCart(req.user._id));
}));

router.delete('/', asyncHandler(async (req, res) => {
  await CartItem.deleteMany({ user: req.user._id });
  res.json(await buildCart(req.user._id));
}));

router.post('/checkout', asyncHandler(async (req, res) => {
  const bodyKey = typeof req.body?.idempotencyKey === 'string' ? req.body.idempotencyKey.trim() : '';
  const headerKey = req.get('Idempotency-Key')?.trim() || '';
  const idempotencyKey = headerKey || bodyKey;
  if (!idempotencyKey || idempotencyKey.length > 128) throw badRequest('A valid checkout key is required.');

  const lock = await acquireCheckoutLock(req.user._id);
  if (!lock) throw conflict('A checkout is already in progress. Please try again in a moment.');

  try {
    const items = await CartItem.find({ user: req.user._id }).populate('book').lean();
    const orderable = items.filter((item) => item.book);
    const existing = await Order.findOne({ user: req.user._id, idempotencyKey }).lean();

    if (existing) {
      // The cart was emptied by the original checkout; a retry with the same key
      // should return the order it already created rather than a new one.
      if (orderable.length === 0) {
        return res.status(200).json({
          order: serializeOrder(existing),
          cart: await buildCart(req.user._id),
          idempotent: true,
        });
      }

      const cartHash = cartFingerprint(orderable);
      if (existing.cartHash !== cartHash) {
        throw conflict('This checkout conflicts with an earlier order using the same key.');
      }

      await CartItem.deleteMany({ user: req.user._id });
      return res.status(200).json({
        order: serializeOrder(existing),
        cart: await buildCart(req.user._id),
        idempotent: true,
      });
    }

    if (!orderable.length) throw badRequest('Your cart is empty.');

    const cartHash = cartFingerprint(orderable);
    const orderItems = [];
    let subtotal = 0;

    for (const item of orderable) {
      const book = serializeBook(item.book);
      const lineTotal = round2(book.priceAmount * item.quantity);

      orderItems.push({
        book: book._id,
        title: book.title,
        authors: book.authors,
        coverImageUrl: book.coverImageUrl,
        unitPrice: book.priceAmount,
        currency: book.priceCurrency,
        quantity: item.quantity,
        lineTotal,
      });
      subtotal = round2(subtotal + lineTotal);
    }

    if (!orderItems.length) throw badRequest('Your cart is empty.');

    const orderNumber = `ORD-${Date.now().toString(36).toUpperCase()}-${crypto
      .randomBytes(3)
      .toString('hex')
      .toUpperCase()}`;

    const orderPayload = {
      orderNumber,
      user: req.user._id,
      items: orderItems,
      subtotal,
      shippingFee: 0,
      total: subtotal,
      currency: orderItems[0].currency,
      idempotencyKey,
      cartHash,
    };

    let order;
    if (await supportsTransactions()) {
      const session = await mongoose.startSession();
      try {
        await session.withTransaction(async () => {
          [order] = await Order.create([orderPayload], { session });
          await CartItem.deleteMany({ user: req.user._id }, { session });
        });
      } finally {
        await session.endSession();
      }
    } else {
      try {
        order = await Order.create(orderPayload);
      } catch (err) {
        // Lost a race with another request using the same key: return the winner.
        if (err?.code !== 11000) throw err;

        const winner = await Order.findOne({ user: req.user._id, idempotencyKey }).lean();
        if (!winner) throw err;
        if (winner.cartHash !== cartHash) {
          throw conflict('This checkout conflicts with an earlier order using the same key.');
        }

        await CartItem.deleteMany({ user: req.user._id });
        return res.status(200).json({
          order: serializeOrder(winner),
          cart: await buildCart(req.user._id),
          idempotent: true,
        });
      }

      await CartItem.deleteMany({ user: req.user._id });
    }

    res.status(201).json({
      order: serializeOrder(order),
      cart: await buildCart(req.user._id),
      idempotent: false,
    });
  } finally {
    await CheckoutLock.deleteOne({ _id: lock._id }).catch(() => {});
  }
}));

export default router;