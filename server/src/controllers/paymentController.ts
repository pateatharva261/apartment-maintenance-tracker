import type { Request, Response, NextFunction } from 'express';
import { Types } from 'mongoose';
import { Flat } from '../models/Flat';
import { Payment } from '../models/Payment';

function readPeriod(request: Request): { month: number; year: number } | null {
  const month = Number(request.query.month);
  const year = Number(request.query.year);
  if (!Number.isInteger(month) || month < 1 || month > 12 || !Number.isInteger(year) || year < 1) {
    return null;
  }
  return { month, year };
}

export async function getPaymentSummary(request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    const period = readPeriod(request);
    if (!period) {
      response.status(400).json({ error: 'Provide a valid month (1-12) and year.' });
      return;
    }

    const [flats, payments] = await Promise.all([
      Flat.find().select('_id flatNumber monthlyFee').sort({ flatNumber: 1 }),
      Payment.find(period).populate('flatId', 'flatNumber'),
    ]);
    const paidByFlat = new Map(payments.map((payment) => [String(payment.flatId._id), payment]));
    const paidAmount = payments.reduce((total, payment) => total + payment.amount, 0);
    const expectedAmount = flats.reduce((total, flat) => total + flat.monthlyFee, 0);

    response.json({
      ...period,
      expectedAmount,
      paidAmount,
      pendingAmount: Math.max(0, expectedAmount - paidAmount),
      paidCount: payments.length,
      pendingCount: flats.length - paidByFlat.size,
      totalFlats: flats.length,
      payments,
      unpaidFlats: flats.filter((flat) => !paidByFlat.has(String(flat._id))),
    });
  } catch (error) {
    next(error);
  }
}

export async function createPayment(request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    const { flatId, month, year, amount, mode } = request.body as {
      flatId?: unknown;
      month?: unknown;
      year?: unknown;
      amount?: unknown;
      mode?: unknown;
    };
    if (typeof flatId !== 'string' || !Types.ObjectId.isValid(flatId)) {
      response.status(400).json({ error: 'A valid flatId is required.' });
      return;
    }
    if (!Number.isInteger(month) || !Number.isInteger(year) || !Number.isFinite(amount)) {
      response.status(400).json({ error: 'month, year, and amount must be numbers.' });
      return;
    }
    if (!(await Flat.exists({ _id: flatId }))) {
      response.status(404).json({ error: 'Flat not found.' });
      return;
    }

    const payment = await Payment.create({ flatId, month, year, amount, mode, paidAt: new Date() });
    response.status(201).json(await payment.populate('flatId', 'flatNumber'));
  } catch (error) {
    next(error);
  }
}
