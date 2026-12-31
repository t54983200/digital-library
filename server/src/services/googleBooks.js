import { config } from '../config.js';
import Book from '../models/Book.js';
import { serializeBook } from '../utils/book.js';

const BASE_URL = 'https://www.googleapis.com/books/v1/volumes';

export class GoogleBooksError extends Error {
  constructor(message, { code = 'GOOGLE_BOOKS_ERROR', status = 502 } = {}) {
    super(message);
    this.name = 'GoogleBooksError';
    this.code = code;
    this.status = status;
  }
}

async function requestJson(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.googleBooksTimeoutMs);

  try {
    const response = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });

    if (!response.ok) {
      let detail = '';
      try {
        const payload = await response.json();
        detail = payload?.error?.message || '';
      } catch {
        // Non-JSON error body; ignore it.
      }
      throw new GoogleBooksError(
        `Google Books API returned ${response.status}${detail ? `: ${detail}` : ''}`,
        {
          code: response.status === 429 ? 'GOOGLE_BOOKS_QUOTA' : 'GOOGLE_BOOKS_HTTP',
          status: response.status === 429 ? 429 : 502,
        }
      );
    }

    return await response.json();
  } catch (error) {
    if (error instanceof GoogleBooksError) throw error;
    if (error.name === 'AbortError') {
      throw new GoogleBooksError('Google Books request timed out.', { code: 'GOOGLE_BOOKS_TIMEOUT' });
    }
    throw new GoogleBooksError(`Google Books request failed: ${error.message}`, {
      code: 'GOOGLE_BOOKS_NETWORK',
    });
  } finally {
    clearTimeout(timer);
  }
}

function cleanDescription(value) {
  if (!value) return '';
  return String(value)
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 12000);
}

function normalizeVolume(volume) {
  const info = volume.volumeInfo || {};
  const saleInfo = volume.saleInfo || {};
  const identifiers = info.industryIdentifiers || [];
  const isbn13 = identifiers.find((item) => item.type === 'ISBN_13')?.identifier;
  const isbn10 = identifiers.find((item) => item.type === 'ISBN_10')?.identifier;
  const listPrice = saleInfo.listPrice;

  return {
    googleBookId: volume.id,
    title: (info.title || 'Untitled').trim(),
    authors: info.authors || [],
    description: cleanDescription(info.description),
    categories: info.categories || [],
    publisher: info.publisher || '',
    publishedDate: info.publishedDate || '',
    pageCount: Number(info.pageCount) || 0,
    coverImageUrl: (info.imageLinks?.thumbnail || info.imageLinks?.smallThumbnail || '')
      .replace('http://', 'https://'),
    previewLink: info.previewLink || '',
    infoLink: info.infoLink || '',
    isbn: isbn13 || isbn10 || '',
    language: info.language || '',
    priceAmount: Number(listPrice?.amount) || 0,
    priceCurrency: (listPrice?.currencyCode || 'USD').toUpperCase(),
    priceAvailable: Boolean(listPrice && listPrice.amount !== undefined && listPrice.amount !== null),
    saleAvailability: saleInfo.availability || '',
    averageRating: Number(info.averageRating) || 0,
    ratingsCount: Number(info.ratingsCount) || 0,
    externalIds: volume.identifiers || {},
  };
}

export async function upsertBooks(books) {
  if (!books || books.length === 0) return;

  const now = new Date();
  const operations = books.map((book) => {
    const { googleBookId, ...data } = book;
    return {
      updateOne: {
        filter: { googleBookId },
        update: {
          $set: { ...data, updatedAt: now },
          $setOnInsert: { totalCopies: 2, loansOut: 0, source: 'google', createdAt: now },
        },
        upsert: true,
      },
    };
  });

  await Book.bulkWrite(operations, { ordered: false });
}

export async function searchGoogleBooks({ q, maxResults = 24, startIndex = 0 }) {
  const url = new URL(BASE_URL);
  url.searchParams.set('q', q);
  url.searchParams.set('maxResults', String(Math.max(1, Math.min(40, maxResults))));
  url.searchParams.set('startIndex', String(Math.max(0, startIndex)));
  url.searchParams.set('printType', 'books');
  if (config.googleBooksApiKey) url.searchParams.set('key', config.googleBooksApiKey);

  const data = await requestJson(url.toString());

  return {
    totalItems: Number(data.totalItems) || 0,
    items: (data.items || []).map(normalizeVolume),
    nextStartIndex: data.nextStartIndex ? Number(data.nextStartIndex) : null,
  };
}

export async function getGoogleBookById(id) {
  const url = new URL(`${BASE_URL}/${encodeURIComponent(id)}`);
  if (config.googleBooksApiKey) url.searchParams.set('key', config.googleBooksApiKey);
  const data = await requestJson(url.toString());
  return normalizeVolume(data);
}

export async function searchLocalBooks(q, limit = 24) {
  const term = String(q || '').trim();
  if (!term) return [];

  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(escaped, 'i');

  const books = await Book.find({
    $or: [
      { title: regex },
      { authors: regex },
      { isbn: regex },
      { description: regex },
    ],
  })
    .limit(Math.max(1, Math.min(100, limit)))
    .sort({ title: 1 })
    .lean();

  return books.map(serializeBook);
}