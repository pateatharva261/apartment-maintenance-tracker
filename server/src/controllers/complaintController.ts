import type { Request, Response, NextFunction } from 'express';
import { Types } from 'mongoose';
import { Complaint } from '../models/Complaint';

export async function listComplaints(request: Request, response: Response, next: NextFunction): Promise<void> {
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

export async function createComplaint(request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    const complaint = await Complaint.create({ ...request.body, status: request.body?.status ?? 'Open' });
    response.status(201).json(complaint);
  } catch (error) {
    next(error);
  }
}

export async function updateComplaint(request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    const id = request.params.id;
    if (typeof id !== 'string' || !Types.ObjectId.isValid(id)) {
      response.status(400).json({ error: 'Invalid complaint id.' });
      return;
    }
    const complaint = await Complaint.findByIdAndUpdate(id, request.body, {
      new: true,
      runValidators: true,
      context: 'query',
    });
    if (!complaint) {
      response.status(404).json({ error: 'Complaint not found.' });
      return;
    }
    response.json(complaint);
  } catch (error) {
    next(error);
  }
}

export async function deleteComplaint(request: Request, response: Response, next: NextFunction): Promise<void> {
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
