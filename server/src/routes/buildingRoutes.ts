import { Router } from 'express';
import { Expense } from '../models/Expense';
import { Notice } from '../models/Notice';
import { handler, ApiError } from '../middleware/handler';

const router = Router();
router.get(
  '/notices',
  handler(async (_req, res) => {
    res.json(await Notice.find().sort({ createdAt: -1 }));
  }),
);
router.post(
  '/notices',
  handler(async (req, res) => {
    const { title, message, priority } = req.body;
    res.status(201).json(await Notice.create({ title, message, priority, createdBy: req.user._id }));
  }),
);
router.get(
  '/expenses',
  handler(async (_req, res) => {
    res.json(await Expense.find().sort({ date: -1, createdAt: -1 }));
  }),
);
router.post(
  '/expenses',
  handler(async (req, res) => {
    const { title, category, amount, date, notes } = req.body;
    res
      .status(201)
      .json(await Expense.create({ title, category, amount, date, notes, createdBy: req.user._id }));
  }),
);
router.put(
  '/expenses/:id',
  handler(async (req, res) => {
    const { title, category, amount, date, notes } = req.body;
    const expense = await Expense.findByIdAndUpdate(
      req.params.id,
      { $set: { title, category, amount, date, notes } },
      { new: true, runValidators: true },
    );
    if (!expense) throw new ApiError(404, 'Expense not found.');
    res.json(expense);
  }),
);
router.delete(
  '/expenses/:id',
  handler(async (req, res) => {
    if (!(await Expense.findByIdAndDelete(req.params.id))) throw new ApiError(404, 'Expense not found.');
    res.status(204).end();
  }),
);
export default router;
