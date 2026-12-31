import { Router } from 'express';
import mongoose from 'mongoose';
import Booking from '../models/Booking.js';
import Book from '../models/Book.js';
import { config } from '../config.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { badRequest, notFound, conflict } from '../utils/errors.js';
import { serializeBooking, serializeBook } from '../utils/book.js';

const router = Router();
router.use(requireAuth);

function isValidBookingId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

router.get('/mine', asyncHandler(async (req, res) => {
  const bookings = await Booking.find({ user: req.user._id })
    .sort({ requestDate: -1 })
    .populate('book')
    .lean();

  res.json({ bookings: bookings.map((booking) => serializeBooking(booking)) });
}));

router.post('/', asyncHandler(async (req, res) => {
  const { bookId, note } = req.body || {};

  if (!mongoose.Types.ObjectId.isValid(bookId)) throw badRequest('A valid book ID is required.');

  if (note !== undefined && note !== null && (typeof note !== 'string' || note.length > 300)) {
    throw badRequest('Note must be 300 characters or fewer.');
  }

  const book = await Book.findById(bookId).lean();
  if (!book) throw notFound('Book not found.');

  const updatedBook = await Book.findOneAndUpdate(
    {
      _id: book._id,
      $expr: { $lt: [{ $ifNull: ['$loansOut', 0] }, '$totalCopies'] },
    },
    { $inc: { loansOut: 1 } },
    { returnDocument: 'after', lean: true }
  );

  if (!updatedBook) {
    throw conflict('All copies of this book are currently on loan. Please try another title.');
  }

  const dueDate = new Date(Date.now() + config.loanDays * 24 * 60 * 60 * 1000);

  let booking;
  try {
    booking = await Booking.create({
      user: req.user._id,
      book: book._id,
      dueDate,
      note: note || '',
    });
  } catch (error) {
    // Keep the copy count consistent if the booking cannot be persisted.
    await Book.updateOne({ _id: book._id }, { $inc: { loansOut: -1 } });
    throw error;
  }

  const saved = await Booking.findById(booking._id).populate('book').lean();

  res.status(201).json({
    booking: serializeBooking(saved),
    book: serializeBook(updatedBook),
  });
}));

router.post('/:id/return', asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!isValidBookingId(id)) throw badRequest('A valid booking ID is required.');

  const existing = await Booking.findOne({ _id: id, user: req.user._id }).lean();
  if (!existing) throw notFound('Booking not found.');

  if (existing.status !== 'active') throw conflict('This booking is not active.');

  const updated = await Booking.findOneAndUpdate(
    { _id: id, user: req.user._id, status: 'active' },
    { $set: { status: 'returned', returnedAt: new Date() } },
    { returnDocument: 'after' }
  ).populate('book');

  if (!updated) throw conflict('This booking was already updated.');

  await Book.updateOne({ _id: existing.book }, { $inc: { loansOut: -1 } });

  res.json({ booking: serializeBooking(updated) });
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!isValidBookingId(id)) throw badRequest('A valid booking ID is required.');

  const existing = await Booking.findOne({ _id: id, user: req.user._id }).lean();
  if (!existing) throw notFound('Booking not found.');

  if (existing.status !== 'active') throw conflict('This booking is not active.');

  const updated = await Booking.findOneAndUpdate(
    { _id: id, user: req.user._id, status: 'active' },
    { $set: { status: 'cancelled' } },
    { returnDocument: 'after' }
  ).populate('book');

  if (!updated) throw conflict('This booking was already updated.');

  await Book.updateOne({ _id: existing.book }, { $inc: { loansOut: -1 } });

  res.json({ booking: serializeBooking(updated) });
}));

export default router;