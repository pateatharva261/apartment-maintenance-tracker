import { Schema, model, type HydratedDocument, type InferSchemaType } from 'mongoose';

const userSchema = new Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, lowercase: true, trim: true },
  phone: { type: String, trim: true },
  passwordHash: { type: String, select: false },
  role: { type: String, enum: ['manager', 'owner'], required: true },
  flatId: { type: Schema.Types.ObjectId, ref: 'Flat', unique: true, sparse: true },
  inviteToken: { type: String, select: false },
  inviteExpiresAt: Date,
  otpHash: { type: String, select: false },
  otpExpiresAt: Date,
  otpAttempts: { type: Number, default: 0 },
  sessionVersion: { type: Number, default: 0 },
  isVerified: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
});
userSchema.index(
  { email: 1, role: 1 },
  { unique: true, partialFilterExpression: { email: { $type: 'string' } } },
);
userSchema.index(
  { phone: 1, role: 1 },
  { unique: true, partialFilterExpression: { phone: { $type: 'string' } } },
);
export type Account = HydratedDocument<InferSchemaType<typeof userSchema>>;
export const User = model('User', userSchema);
