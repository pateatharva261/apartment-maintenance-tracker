import { Schema, model, type Types } from 'mongoose';

export const COMPLAINT_CATEGORIES = [
  'Lift',
  'Water Tank',
  'Electricity',
  'Plumbing',
  'Cleaning',
  'Other',
] as const;
export const COMPLAINT_PRIORITIES = ['Low', 'Medium', 'High'] as const;
export const COMPLAINT_STATUSES = ['Open', 'In Progress', 'Resolved'] as const;

export interface ComplaintDocument {
  flatId?: Types.ObjectId;
  image?: string;
  flatNumber: string;
  category: (typeof COMPLAINT_CATEGORIES)[number];
  description: string;
  priority: (typeof COMPLAINT_PRIORITIES)[number];
  status: (typeof COMPLAINT_STATUSES)[number];
}

const complaintSchema = new Schema<ComplaintDocument>(
  {
    flatId: { type: Schema.Types.ObjectId, ref: 'Flat', index: true },
    image: {
      type: String,
      maxlength: 700000,
      match: /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/,
    },
    flatNumber: { type: String, required: true, trim: true },
    category: { type: String, required: true, enum: COMPLAINT_CATEGORIES },
    description: { type: String, required: true, trim: true },
    priority: { type: String, required: true, enum: COMPLAINT_PRIORITIES },
    status: { type: String, required: true, enum: COMPLAINT_STATUSES },
  },
  { timestamps: true },
);

export const Complaint = model<ComplaintDocument>('Complaint', complaintSchema);
