import mongoose from 'mongoose';

const cartItemSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    book: { type: mongoose.Schema.Types.ObjectId, ref: 'Book', required: true },
    quantity: { type: Number, required: true, default: 1, min: 1, max: 10 },
    addedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

cartItemSchema.index({ user: 1, book: 1 }, { unique: true });

export default mongoose.model('CartItem', cartItemSchema);