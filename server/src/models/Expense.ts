import { Schema, model } from 'mongoose';

export const Expense = model(
  'Expense',
  new Schema({
    title: { type: String, required: true, trim: true, maxlength: 120 },
    category: { type: String, required: true, trim: true, maxlength: 80 },
    amount: { type: Number, required: true, min: 1, validate: Number.isFinite },
    date: { type: Date, required: true },
    notes: { type: String, trim: true, maxlength: 2000 },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    createdAt: { type: Date, default: Date.now },
  }),
);
