import type { Request, Response, NextFunction } from 'express';
import { Types } from 'mongoose';
import { Flat } from '../models/Flat';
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
    const flat = await Flat.create(request.body);
    response.status(201).json(flat);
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
    const flat = await Flat.findByIdAndUpdate(id, request.body, {
      new: true,
      runValidators: true,
      context: 'query',
    });
    if (!flat) {
      response.status(404).json({ error: 'Flat not found.' });
      return;
    }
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
    response.status(204).end();
  } catch (error) {
    next(error);
  }
}
