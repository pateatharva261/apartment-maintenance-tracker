import { Schema, model } from 'mongoose';

export const Notice = model(
  'Notice',
  new Schema({
    title: { type: String, required: true, trim: true, maxlength: 120 },
    message: { type: String, required: true, trim: true, maxlength: 3000 },
    priority: { type: String, enum: ['Normal', 'Urgent'], default: 'Normal', required: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    createdAt: { type: Date, default: Date.now },
  }),
);
