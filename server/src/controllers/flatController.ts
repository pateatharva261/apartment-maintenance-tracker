import type { Request, Response, NextFunction } from 'express';
import { Types } from 'mongoose';
import { Flat } from '../models/Flat';
import { User } from '../models/User';
import { Complaint } from '../models/Complaint';
import { linkOwner, issueInvite } from '../owners';
import { handler, ApiError, text } from '../middleware/handler';
import { Payment } from '../models/Payment';

export async function listFlats(_request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    response.json(await Flat.find().sort({ flatNumber: 1 }));
  } catch (error) {
    next(error);
  }
}

export async function getFlat(request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    const id = request.params.id;
    if (typeof id !== 'string' || !Types.ObjectId.isValid(id)) {
      response.status(400).json({ error: 'Invalid flat id.' });
      return;
    }
    const flat = await Flat.findById(id);
    if (!flat) {
      response.status(404).json({ error: 'Flat not found.' });
      return;
    }
    response.json(flat);
  } catch (error) {
    next(error);
  }
}

export async function createFlat(request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    const { flatNumber, residentName, phone, email, monthlyFee } = request.body;
    const flat = await Flat.create({
      flatNumber,
      residentName,
      phone,
      email: text(email) || undefined,
      monthlyFee,
    });
    response.status(201).json({ ...flat.toObject(), ...(await issueInvite(flat)) });
  } catch (error) {
    next(error);
  }
}

export async function updateFlat(request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    const id = request.params.id;
    if (typeof id !== 'string' || !Types.ObjectId.isValid(id)) {
      response.status(400).json({ error: 'Invalid flat id.' });
      return;
    }
    const flat = await Flat.findById(id);
    if (!flat) {
      response.status(404).json({ error: 'Flat not found.' });
      return;
    }
    for (const key of ['flatNumber', 'residentName', 'phone', 'monthlyFee'])
      if (key in request.body) flat.set(key, request.body[key]);
    if ('email' in request.body) flat.email = text(request.body.email) || undefined;
    const renamed = flat.isModified('flatNumber');
    await flat.save();
    await linkOwner(flat);
    if (renamed) await Complaint.updateMany({ flatId: flat._id }, { $set: { flatNumber: flat.flatNumber } });
    response.json(flat);
  } catch (error) {
    next(error);
  }
}

export async function deleteFlat(request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    const id = request.params.id;
    if (typeof id !== 'string' || !Types.ObjectId.isValid(id)) {
      response.status(400).json({ error: 'Invalid flat id.' });
      return;
    }
    if (await Payment.exists({ flatId: id })) {
      response.status(400).json({ error: 'Cannot delete a flat with recorded payments.' });
      return;
    }
    const flat = await Flat.findByIdAndDelete(id);
    if (!flat) {
      response.status(404).json({ error: 'Flat not found.' });
      return;
    }
    await User.deleteOne({ role: 'owner', flatId: id });
    response.status(204).end();
  } catch (error) {
    next(error);
  }
}

export const inviteOwner = handler(async (req, res) => {
  const flat = await Flat.findById(req.params.id);
  if (!flat) throw new ApiError(404, 'Flat not found.');
  res.json(await issueInvite(flat));
});
