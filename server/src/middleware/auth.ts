import { type RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { jwtSecret } from '../config/auth';
import { User, type Account } from '../models/User';
import { Flat } from '../models/Flat';

declare global {
  namespace Express {
    interface Request {
      user: Account;
    }
  }
}

export function signToken(user: Account) {
  return jwt.sign({ version: user.sessionVersion }, jwtSecret, {
    subject: String(user._id),
    algorithm: 'HS256',
    expiresIn: '8h',
  });
}

export const requireAuth: RequestHandler = async (req, res, next) => {
  const raw = req.get('Authorization')?.match(/^Bearer (\S+)$/i)?.[1];
  let claims;
  try {
    claims = jwt.verify(raw || '', jwtSecret, { algorithms: ['HS256'] });
    if (typeof claims === 'string' || !claims.sub) throw new Error();
  } catch {
    res.status(401).json({ error: 'Please sign in again.' });
    return;
  }
  try {
    const user = await User.findOne({ _id: claims.sub, sessionVersion: claims.version, isVerified: true });
    if (
      !user ||
      (user.role === 'owner' &&
        (!user.flatId ||
          !(await Flat.exists({ _id: user.flatId, phone: user.phone, email: user.email ?? null }))))
    ) {
      res.status(401).json({ error: 'Session expired. Please sign in again.' });
      return;
    }
    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
};

export function requireRole(role: 'manager' | 'owner'): RequestHandler {
  return (req, res, next) => {
    if (req.user.role !== role) {
      res.status(403).json({ error: 'You do not have access to this area.' });
      return;
    }
    next();
  };
}
