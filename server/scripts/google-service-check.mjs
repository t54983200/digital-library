import mongoose from 'mongoose';
import { config } from '../src/config.js';
import { searchGoogleBooks, upsertBooks } from '../src/services/googleBooks.js';
import Book from '../src/models/Book.js';

const TEST_ID = 'test-google-service';
const results = [];

function check(name, condition, detail = '') {
  results.push({ name, ok: Boolean(condition), detail });
  console.log(`${condition ? 'PASS' : 'FAIL'}  ${name}${detail ? `  -- ${detail}` : ''}`);
}

const fakeItem = {
  id: TEST_ID,
  volumeInfo: {
    title: 'Dune (Updated)',
    authors: ['Frank Herbert'],
    description: '<b>Hello</b> &amp; welcome <i>here</i>',
    industryIdentifiers: [{ type: 'ISBN_13', identifier: '9780441013593' }],
    imageLinks: { thumbnail: 'http://books.google.com/books/images.jpg' },
    publishedDate: '1965-08-01',
    pageCount: 688,
    categories: ['Fiction', 'Science Fiction'],
    infoLink: 'https://example.com/book',
    previewLink: 'https://example.com/preview',
    averageRating: 4.5,
    ratingsCount: 12,
  },
  saleInfo: {
    listPrice: { amount: 12.5, currencyCode: 'USD' },
    availability: 'InStock',
  },
};

try {
  await mongoose.connect(config.mongoUri);
  console.log('Connected:', mongoose.connection.name);

  await Book.deleteOne({ googleBookId: TEST_ID });
  await Book.create({
    googleBookId: TEST_ID,
    title: 'Old title',
    authors: ['Old Author'],
    description: 'old',
    priceAmount: 1,
    priceAvailable: true,
    totalCopies: 2,
    loansOut: 1,
    source: 'test',
  });

  globalThis.fetch = async () =>
    new Response(JSON.stringify({ totalItems: 1, items: [fakeItem], nextStartIndex: null }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });

  const data = await searchGoogleBooks({ q: 'dune', maxResults: 10 });
  check('Google search normalizes one result', data.items.length === 1 && data.totalItems === 1);
  check('Google result has a title', data.items[0]?.title === 'Dune (Updated)');

  await upsertBooks(data.items);
  const book = await Book.findOne({ googleBookId: TEST_ID }).lean();

  check('price parsed from saleInfo', book && book.priceAmount === 12.5 && book.priceAvailable === true);
  check('currency preserved', book?.priceCurrency === 'USD');
  check('sale availability preserved', book?.saleAvailability === 'InStock');
  check('ISBN parsed', book?.isbn === '9780441013593');
  check('description HTML stripped and entities decoded', book?.description === 'Hello & welcome here', book?.description);
  check('cover upgraded to HTTPS', book?.coverImageUrl?.startsWith('https://'), book?.coverImageUrl);
  check('page count and metadata parsed', book?.pageCount === 688 && book?.publishedDate === '1965-08-01');
  check('existing loansOut preserved', book?.loansOut === 1, `loansOut=${book?.loansOut}`);
  check('existing totalCopies preserved', book?.totalCopies === 2, `totalCopies=${book?.totalCopies}`);

  const doc = await Book.findOne({ googleBookId: TEST_ID });
  if (doc) {
    doc.loansOut = 0;
    doc.title = 'Old title';
    doc.description = 'old';
    doc.priceAmount = 1;
    doc.priceAvailable = true;
    await doc.save();
  }
} catch (error) {
  console.error('Google service check crashed:', error);
  process.exitCode = 1;
} finally {
  await Book.deleteOne({ googleBookId: TEST_ID });
  await mongoose.disconnect();
  const failed = results.filter((result) => !result.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  if (failed.length) process.exitCode = 1;
}