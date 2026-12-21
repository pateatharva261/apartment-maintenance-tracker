export interface Flat {
  _id: string;
  flatNumber: string;
  residentName: string;
  phone: string;
  monthlyFee: number;
}

export type PaymentMode = 'UPI' | 'Cash' | 'Bank Transfer' | 'Card';
export interface Payment {
  _id: string;
  flatId: { _id: string; flatNumber: string };
  month: number;
  year: number;
  amount: number;
  mode: PaymentMode;
  paidAt: string;
}
export interface PaymentSummary {
  month: number;
  year: number;
  paidAmount: number;
  pendingAmount: number;
  expectedAmount: number;
  paidCount: number;
  pendingCount: number;
  totalFlats: number;
  payments: Payment[];
  unpaidFlats: Flat[];
}

export type ComplaintStatus = 'Open' | 'In Progress' | 'Resolved';
export type ComplaintPriority = 'Low' | 'Medium' | 'High';
export type ComplaintCategory = 'Lift' | 'Water Tank' | 'Electricity' | 'Plumbing' | 'Cleaning' | 'Other';
export interface Complaint {
  _id: string;
  flatNumber: string;
  category: ComplaintCategory;
  description: string;
  priority: ComplaintPriority;
  status: ComplaintStatus;
  createdAt: string;
  updatedAt: string;
}

const API_BASE = (import.meta.env.VITE_API_URL ?? 'http://localhost:5000/api').replace(/\/$/, '');

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  });
  if (!response.ok) {
    const payload = await response.json().catch(() => null) as { error?: string } | null;
    throw new Error(payload?.error ?? `Request failed (${response.status})`);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export const api = {
  listFlats: () => request<Flat[]>('/flats'),
  createFlat: (flat: Omit<Flat, '_id'>) => request<Flat>('/flats', { method: 'POST', body: JSON.stringify(flat) }),
  updateFlat: (id: string, flat: Partial<Omit<Flat, '_id'>>) => request<Flat>(`/flats/${id}`, { method: 'PUT', body: JSON.stringify(flat) }),
  deleteFlat: (id: string) => request<{ message: string }>(`/flats/${id}`, { method: 'DELETE' }),
  getPaymentSummary: (month: number, year: number) => request<PaymentSummary>(`/payments/summary?month=${month}&year=${year}`),
  createPayment: (payment: { flatId: string; month: number; year: number; amount: number; mode: PaymentMode }) =>
    request<Payment>('/payments', { method: 'POST', body: JSON.stringify(payment) }),
  listComplaints: (filters?: { status?: ComplaintStatus; priority?: ComplaintPriority }) => {
    const query = new URLSearchParams();
    if (filters?.status) query.set('status', filters.status);
    if (filters?.priority) query.set('priority', filters.priority);
    const suffix = query.toString();
    return request<Complaint[]>(`/complaints${suffix ? `?${suffix}` : ''}`);
  },
  createComplaint: (complaint: Pick<Complaint, 'flatNumber' | 'category' | 'description' | 'priority'>) =>
    request<Complaint>('/complaints', { method: 'POST', body: JSON.stringify(complaint) }),
  updateComplaint: (id: string, update: Partial<Pick<Complaint, 'status' | 'priority'>>) =>
    request<Complaint>(`/complaints/${id}`, { method: 'PATCH', body: JSON.stringify(update) }),
  deleteComplaint: (id: string) => request<{ message: string }>(`/complaints/${id}`, { method: 'DELETE' }),
};
