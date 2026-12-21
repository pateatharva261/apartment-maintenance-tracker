import { Router } from 'express';
import { Types } from 'mongoose';
import { Flat } from '../models/Flat';
import { Payment } from '../models/Payment';
import { Complaint } from '../models/Complaint';
import { Notice } from '../models/Notice';
import { handler, ApiError, text } from '../middleware/handler';
import { linkOwner } from '../owners';
import { session } from './authRoutes';

const router = Router();

router.get(
  '/dashboard',
  handler(async (req, res) => {
    const flatId = req.user.flatId;
    const [flat, payments, notices] = await Promise.all([
      Flat.findById(flatId).orFail(),
      Payment.find({ flatId }).sort({ year: -1, month: -1 }).populate('flatId', 'flatNumber'),
      Notice.find().sort({ createdAt: -1 }),
    ]);
    const now = new Date();
    const month = now.getMonth() + 1,
      year = now.getFullYear();
    const paid = payments.some((p) => p.month === month && p.year === year);
    res.json({ flat, payments, notices, month, year, paid, dues: paid ? 0 : flat.monthlyFee });
  }),
);

router.post(
  '/payments',
  handler(async (req, res) => {
    const flat = await Flat.findById(req.user.flatId).orFail();
    const now = new Date();
    const { month = now.getMonth() + 1, year = now.getFullYear(), mode } = req.body;
    if (!Number.isInteger(month) || !Number.isInteger(year) || year < 1)
      throw new ApiError(400, 'Invalid billing period.');
    const payment = await Payment.create({
      flatId: flat._id,
      amount: flat.monthlyFee,
      month,
      year,
      mode,
      paidAt: now,
    });
    res.status(201).json(await payment.populate('flatId', 'flatNumber'));
  }),
);

router.get(
  '/receipts/:paymentId',
  handler(async (req, res) => {
    const id = text(req.params.paymentId);
    if (!Types.ObjectId.isValid(id)) throw new ApiError(400, 'Invalid payment ID.');
    const payment = await Payment.findOne({ _id: id, flatId: req.user.flatId }).populate(
      'flatId',
      'flatNumber',
    );
    if (!payment) throw new ApiError(404, 'Receipt not found.');
    res.json({ payment, residentName: req.user.name });
  }),
);

router.get(
  '/complaints',
  handler(async (req, res) => {
    res.json(await Complaint.find({ flatId: req.user.flatId }).sort({ createdAt: -1 }));
  }),
);

router.post(
  '/complaints',
  handler(async (req, res) => {
    const flat = await Flat.findById(req.user.flatId).orFail();
    const { category, description, priority, image } = req.body;
    const complaint = await Complaint.create({
      flatId: flat._id,
      flatNumber: flat.flatNumber,
      category,
      description,
      priority,
      image,
      status: 'Open',
    });
    res.status(201).json(complaint);
  }),
);

router.patch(
  '/flat',
  handler(async (req, res) => {
    if (
      !Object.keys(req.body).length ||
      Object.keys(req.body).some((k) => !['residentName', 'phone', 'email'].includes(k))
    )
      throw new ApiError(400, 'Only resident name, phone and email can be changed.');
    const flat = await Flat.findById(req.user.flatId).orFail();
    if ('residentName' in req.body) flat.residentName = text(req.body.residentName);
    if ('phone' in req.body) flat.phone = text(req.body.phone);
    if ('email' in req.body) flat.email = text(req.body.email) || undefined;
    await flat.save();
    const user = await linkOwner(flat);
    res.json(await session(user));
  }),
);
export default router;
