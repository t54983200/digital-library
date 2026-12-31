import { Router } from 'express';
import mongoose from 'mongoose';
import Book from '../models/Book.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { badRequest, notFound } from '../utils/errors.js';
import { serializeBook } from '../utils/book.js';
import {
  searchGoogleBooks,
  upsertBooks,
  searchLocalBooks,
  getGoogleBookById,
} from '../services/googleBooks.js';

const router = Router();

function parseLimit(value, fallback, max) {
  const parsed = Number.parseInt(value, 10);
  if (Number.isNaN(parsed)) return fallback;
  return Math.max(1, Math.min(max, parsed));
}

// Local catalog browsing / fallback search. Also used by the UI when Google is unavailable.
router.get('/catalog', asyncHandler(async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const limit = parseLimit(req.query.limit, 12, 50);

  if (q) {
    const results = await searchLocalBooks(q, limit);
    return res.json({ results, totalItems: results.length, source: 'local' });
  }

  const books = await Book.find({})
    .sort({ title: 1 })
    .limit(limit)
    .lean();

  res.json({ results: books.map(serializeBook), totalItems: books.length, source: 'local' });
}));

// Search through Google Books, upserting matches into MongoDB so they can be
// carted/booked. Falls back to the local catalog when Google is unavailable
// (quota, network, timeout) instead of failing the whole request.
router.get('/search', asyncHandler(async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  if (!q) throw badRequest('Please enter a search term.');

  const parsedMax = Number.parseInt(req.query.maxResults, 10);
  const maxResults = Number.isFinite(parsedMax)
    ? Math.max(1, Math.min(40, parsedMax))
    : 24;
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const startIndex = (page - 1) * maxResults;

  try {
    const data = await searchGoogleBooks({ q, maxResults, startIndex });
    await upsertBooks(data.items);

    const ids = data.items.map((book) => book.googleBookId);
    const saved = ids.length
      ? await Book.find({ googleBookId: { $in: ids } }).lean()
      : [];
    const byGoogleId = new Map(saved.map((book) => [book.googleBookId, serializeBook(book)]));

    const results = data.items.map((item) => byGoogleId.get(item.googleBookId)
      || serializeBook({ ...item, totalCopies: 2, loansOut: 0 }));

    res.json({
      results,
      totalItems: data.totalItems,
      nextStartIndex: data.nextStartIndex,
      source: 'google',
      query: q,
    });
  } catch (error) {
    const results = await searchLocalBooks(q, Math.max(maxResults, 24));
    res.json({
      results,
      totalItems: results.length,
      nextStartIndex: null,
      source: 'local',
      query: q,
      warning: error?.code === 'GOOGLE_BOOKS_QUOTA'
        ? 'Google Books is rate-limited right now, so showing matches from the local catalog.'
        : 'Google Books is unavailable right now, so showing matches from the local catalog.',
    });
  }
}));

router.get('/:id', asyncHandler(async (req, res) => {
  const { id } = req.params;

  const local = mongoose.Types.ObjectId.isValid(id)
    ? await Book.findById(id).lean()
    : null;
  if (local) return res.json({ book: serializeBook(local) });

  try {
    const normalized = await getGoogleBookById(id);
    await upsertBooks([normalized]);
    const saved = await Book.findOne({ googleBookId: normalized.googleBookId }).lean();
    return res.json({ book: serializeBook(saved) });
  } catch {
    throw notFound('Book not found in the catalog.');
  }
}));

export default router;