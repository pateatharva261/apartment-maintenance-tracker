import { getToken } from './token';

export interface Flat {
  email?: string;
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
  image?: string;
  _id: string;
  flatNumber: string;
  category: ComplaintCategory;
  description: string;
  priority: ComplaintPriority;
  status: ComplaintStatus;
  createdAt: string;
  updatedAt: string;
}

export type Profile = {
  user: {
    _id: string;
    name: string;
    role: 'manager' | 'owner';
    flatId?: string;
    email?: string;
    phone?: string;
  };
  flat: Flat | null;
};
export type Session = Profile & { token: string };
export type Invitation = { inviteLink: string; inviteCode: string; inviteExpiresAt: string };
export type Notice = {
  _id: string;
  title: string;
  message: string;
  priority: 'Urgent' | 'Normal';
  createdAt: string;
};
export type Expense = {
  _id: string;
  title: string;
  amount: number;
  category: string;
  date: string;
  notes?: string;
};
export type OwnerDashboard = {
  flat: Flat;
  payments: Payment[];
  notices: Notice[];
  month: number;
  year: number;
  paid: boolean;
  dues: number;
};
export type Receipt = { payment: Payment; residentName: string };

const defaultApi = import.meta.env.PROD ? '/api' : 'http://localhost:5000/api';
const API_BASE = (import.meta.env.VITE_API_URL ?? defaultApi).replace(/\/$/, '');

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getToken();
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
      ...init?.headers,
    },
  });
  if (
    response.status === 401 &&
    token &&
    token === getToken() &&
    (!path.startsWith('/auth/') || path === '/auth/me')
  )
    window.dispatchEvent(new Event('haven:expired'));
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(payload?.error ?? `Request failed (${response.status})`);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

function send<T>(url: string, body: unknown, method = 'POST') {
  return request<T>(url, { method, body: JSON.stringify(body) });
}
export const api = {
  me: () => request<Profile>('/auth/me'),
  login: (role: 'manager' | 'owner', identifier: string, password: string) =>
    send<Session>('/auth/' + role + '/login', { identifier, password }),
  requestOtp: (identifier: string) => send<{ devOtp?: string }>('/auth/owner/request-otp', { identifier }),
  verifyOtp: (identifier: string, otp: string) =>
    send<Session>('/auth/owner/verify-otp', { identifier, otp }),
  acceptInvite: (inviteCode: string, newPassword: string) =>
    send<Session>('/auth/owner/accept-invite', { inviteCode, newPassword }),
  invite: (id: string) => send<Invitation>('/flats/' + id + '/invite', {}),
  notices: () => request<Notice[]>('/notices'),
  postNotice: (notice: Omit<Notice, '_id' | 'createdAt'>) => send<Notice>('/notices', notice),
  expenses: () => request<Expense[]>('/expenses'),
  saveExpense: (expense: Omit<Expense, '_id'>, id?: string) =>
    send<Expense>(id ? '/expenses/' + id : '/expenses', expense, id ? 'PUT' : 'POST'),
  removeExpense: (id: string) => request<void>('/expenses/' + id, { method: 'DELETE' }),
  dashboard: () => request<OwnerDashboard>('/owner/dashboard'),
  pay: (month: number, year: number, mode: PaymentMode) =>
    send<Payment>('/owner/payments', { month, year, mode }),
  receipt: (id: string) => request<Receipt>('/owner/receipts/' + id),
  myComplaints: () => request<Complaint[]>('/owner/complaints'),
  report: (complaint: Pick<Complaint, 'category' | 'description' | 'priority' | 'image'>) =>
    send<Complaint>('/owner/complaints', complaint),
  editContact: (contact: Pick<Flat, 'residentName' | 'email' | 'phone'>) =>
    send<Session>('/owner/flat', contact, 'PATCH'),
  listFlats: () => request<Flat[]>('/flats'),
  createFlat: (flat: Omit<Flat, '_id'>) =>
    request<Flat & Invitation>('/flats', { method: 'POST', body: JSON.stringify(flat) }),
  updateFlat: (id: string, flat: Partial<Omit<Flat, '_id'>>) =>
    request<Flat>(`/flats/${id}`, { method: 'PUT', body: JSON.stringify(flat) }),
  deleteFlat: (id: string) => request<{ message: string }>(`/flats/${id}`, { method: 'DELETE' }),
  getPaymentSummary: (month: number, year: number) =>
    request<PaymentSummary>(`/payments/summary?month=${month}&year=${year}`),
  createPayment: (payment: {
    flatId: string;
    month: number;
    year: number;
    amount: number;
    mode: PaymentMode;
  }) => request<Payment>('/payments', { method: 'POST', body: JSON.stringify(payment) }),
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
