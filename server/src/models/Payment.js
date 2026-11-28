import mongoose from 'mongoose';

const paymentSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
    amount: { type: Number, required: true, min: 0 },
    mode: { type: String, enum: ['Cash', 'UPI', 'Bank', 'Other'], default: 'Cash' },
    paymentDate: { type: Date, default: Date.now },
    remarks: { type: String, default: '', trim: true }
  },
  { timestamps: true }
);

paymentSchema.index({ student: 1, paymentDate: -1 });

export const Payment = mongoose.model('Payment', paymentSchema);
