import { Schema, model } from 'mongoose';

export interface FlatDocument {
  flatNumber: string;
  residentName: string;
  phone: string;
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
  phone: { type: String, required: true, trim: true },
  monthlyFee: { type: Number, required: true, min: 1 },
});

export const Flat = model<FlatDocument>('Flat', flatSchema);
