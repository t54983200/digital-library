import mongoose from 'mongoose';

const orderItemSchema = new mongoose.Schema(
  {
    book: { type: mongoose.Schema.Types.ObjectId, ref: 'Book', default: null },
    title: { type: String, required: true, maxlength: 300 },
    authors: { type: [String], default: [] },
    coverImageUrl: { type: String, default: '' },
    unitPrice: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'USD', uppercase: true },
    quantity: { type: Number, required: true, min: 1 },
    lineTotal: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, required: true, unique: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    items: { type: [orderItemSchema], default: [] },
    subtotal: { type: Number, required: true, min: 0 },
    shippingFee: { type: Number, default: 0, min: 0 },
    total: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'USD', uppercase: true },
    status: { type: String, enum: ['confirmed', 'cancelled'], default: 'confirmed' },
    placedAt: { type: Date, default: Date.now },
    idempotencyKey: { type: String, maxlength: 128 },
    cartHash: { type: String, maxlength: 64 },
  },
  {
    timestamps: true,
    indexes: [
      {
        key: { user: 1, idempotencyKey: 1 },
        unique: true,
        partialFilterExpression: { idempotencyKey: { $type: 'string' } },
      },
    ],
  }
);

export default mongoose.model('Order', orderSchema);