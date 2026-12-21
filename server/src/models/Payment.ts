import { Schema, model, Types } from 'mongoose';

export const PAYMENT_MODES = ['UPI', 'Cash', 'Bank Transfer', 'Card'] as const;

export interface PaymentDocument {
  flatId: Types.ObjectId;
  month: number;
  year: number;
  amount: number;
  mode: (typeof PAYMENT_MODES)[number];
  paidAt: Date;
}

const paymentSchema = new Schema<PaymentDocument>({
  flatId: { type: Schema.Types.ObjectId, ref: 'Flat', required: true },
  month: { type: Number, required: true, min: 1, max: 12 },
  year: { type: Number, required: true },
  amount: { type: Number, required: true, min: 1 },
  mode: { type: String, required: true, enum: PAYMENT_MODES },
  paidAt: { type: Date, required: true },
});

paymentSchema.index({ flatId: 1, month: 1, year: 1 }, { unique: true });

export const Payment = model<PaymentDocument>('Payment', paymentSchema);
