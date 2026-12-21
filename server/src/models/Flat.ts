import { Schema, model } from 'mongoose';

export interface FlatDocument {
  flatNumber: string;
  residentName: string;
  phone: string;
  email?: string;
  monthlyFee: number;
}

const flatSchema = new Schema<FlatDocument>({
  flatNumber: {
    type: String,
    required: true,
    unique: true,
    uppercase: true,
    trim: true,
  },
  residentName: { type: String, required: true, trim: true },
  phone: { type: String, required: true, trim: true, unique: true },
  email: {
    type: String,
    trim: true,
    lowercase: true,
    unique: true,
    sparse: true,
    match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  },
  monthlyFee: { type: Number, required: true, min: 1 },
});

export const Flat = model<FlatDocument>('Flat', flatSchema);
