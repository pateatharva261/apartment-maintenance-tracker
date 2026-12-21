import { Schema, model } from 'mongoose';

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
  flatNumber: string;
  category: (typeof COMPLAINT_CATEGORIES)[number];
  description: string;
  priority: (typeof COMPLAINT_PRIORITIES)[number];
  status: (typeof COMPLAINT_STATUSES)[number];
}

const complaintSchema = new Schema<ComplaintDocument>(
  {
    flatNumber: { type: String, required: true, trim: true },
    category: { type: String, required: true, enum: COMPLAINT_CATEGORIES },
    description: { type: String, required: true, trim: true },
    priority: { type: String, required: true, enum: COMPLAINT_PRIORITIES },
    status: { type: String, required: true, enum: COMPLAINT_STATUSES },
  },
  { timestamps: true },
);

export const Complaint = model<ComplaintDocument>('Complaint', complaintSchema);
