import type { Request, Response, NextFunction } from 'express';
import { Types } from 'mongoose';
import { Flat } from '../models/Flat';
import { Complaint } from '../models/Complaint';

export async function listComplaints(
  request: Request,
  response: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const filter: Record<string, string> = {};
    for (const key of ['status', 'category', 'priority', 'flatNumber']) {
      const value = request.query[key];
      if (typeof value === 'string' && value.trim()) filter[key] = value.trim();
    }
    response.json(await Complaint.find(filter).sort({ createdAt: -1 }));
  } catch (error) {
    next(error);
  }
}

export async function getComplaint(request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    const id = request.params.id;
    if (typeof id !== 'string' || !Types.ObjectId.isValid(id)) {
      response.status(400).json({ error: 'Invalid complaint id.' });
      return;
    }
    const complaint = await Complaint.findById(id);
    if (!complaint) {
      response.status(404).json({ error: 'Complaint not found.' });
      return;
    }
    response.json(complaint);
  } catch (error) {
    next(error);
  }
}

export async function createComplaint(
  request: Request,
  response: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { flatNumber, category, description, priority, status = 'Open' } = request.body;
    const flat = typeof flatNumber === 'string' ? await Flat.findOne({ flatNumber }) : null;
    const complaint = await Complaint.create({
      flatNumber: flat?.flatNumber ?? flatNumber,
      flatId: flat?._id,
      category,
      description,
      priority,
      status,
    });
    response.status(201).json(complaint);
  } catch (error) {
    next(error);
  }
}

export async function updateComplaint(
  request: Request,
  response: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const id = request.params.id;
    if (typeof id !== 'string' || !Types.ObjectId.isValid(id)) {
      response.status(400).json({ error: 'Invalid complaint id.' });
      return;
    }
    const { status, priority, category, description } = request.body;
    const complaint = await Complaint.findByIdAndUpdate(
      id,
      { $set: { status, priority, category, description } },
      {
        new: true,
        runValidators: true,
        context: 'query',
      },
    );
    if (!complaint) {
      response.status(404).json({ error: 'Complaint not found.' });
      return;
    }
    response.json(complaint);
  } catch (error) {
    next(error);
  }
}

export async function deleteComplaint(
  request: Request,
  response: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const id = request.params.id;
    if (typeof id !== 'string' || !Types.ObjectId.isValid(id)) {
      response.status(400).json({ error: 'Invalid complaint id.' });
      return;
    }
    const complaint = await Complaint.findByIdAndDelete(id);
    if (!complaint) {
      response.status(404).json({ error: 'Complaint not found.' });
      return;
    }
    response.status(204).end();
  } catch (error) {
    next(error);
  }
}
