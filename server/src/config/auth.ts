import { randomBytes } from 'node:crypto';

export const demoManagerEmail = 'manager@haven.local';
export const production = process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';
const domain = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
export const clientUrl = new URL(
  process.env.CLIENT_URL || (domain ? 'https://' + domain : 'http://localhost:5173'),
).origin;
export const demoOtp = !production && (process.env.OTP_DEMO_MODE ?? 'true') === 'true';
const configured = process.env.JWT_SECRET?.trim();
if (production && (!configured || configured.length < 32)) {
  throw new Error('Configure a strong JWT_SECRET of at least 32 characters for production.');
}
export const jwtSecret = configured || randomBytes(48).toString('hex');
