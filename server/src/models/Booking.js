import mongoose from 'mongoose';

const bookingSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    book: { type: mongoose.Schema.Types.ObjectId, ref: 'Book', required: true, index: true },
    status: {
      type: String,
      enum: ['active', 'returned', 'cancelled'],
      default: 'active',
      index: true,
    },
    requestDate: { type: Date, default: Date.now },
    dueDate: { type: Date, required: true },
    returnedAt: { type: Date, default: null },
    note: { type: String, default: '', maxlength: 300 },
  },
  { timestamps: true }
);

bookingSchema.index({ user: 1, status: 1 });
bookingSchema.index({ book: 1, status: 1 });

export default mongoose.model('Booking', bookingSchema);