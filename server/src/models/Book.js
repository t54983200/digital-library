import mongoose from 'mongoose';

const bookSchema = new mongoose.Schema(
  {
    googleBookId: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 300 },
    authors: { type: [String], default: [] },
    description: { type: String, default: '', maxlength: 20000 },
    categories: { type: [String], default: [] },
    publisher: { type: String, default: '' },
    publishedDate: { type: String, default: '' },
    pageCount: { type: Number, default: 0 },
    coverImageUrl: { type: String, default: '' },
    previewLink: { type: String, default: '' },
    infoLink: { type: String, default: '' },
    isbn: { type: String, default: '' },
    language: { type: String, default: '' },
    priceAmount: { type: Number, default: 0, min: 0 },
    priceCurrency: { type: String, default: 'USD', uppercase: true },
    priceAvailable: { type: Boolean, default: false },
    saleAvailability: { type: String, default: '' },
    averageRating: { type: Number, default: 0 },
    ratingsCount: { type: Number, default: 0 },
    totalCopies: { type: Number, default: 2, min: 1 },
    loansOut: { type: Number, default: 0, min: 0 },
    source: { type: String, default: 'google' },
    externalIds: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

export default mongoose.model('Book', bookSchema);