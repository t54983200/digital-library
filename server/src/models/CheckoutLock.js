import mongoose from 'mongoose';

const checkoutLockSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    expiresAt: { type: Date, required: true, index: { expiresAfterSeconds: 0 } },
  },
  { versionKey: false }
);

checkoutLockSchema.index({ user: 1 }, { unique: true });

export default mongoose.model('CheckoutLock', checkoutLockSchema);