import { Router } from 'express';
import { randomInt, createHmac } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { rateLimit } from 'express-rate-limit';
import { User, type Account } from '../models/User';
import { Flat } from '../models/Flat';
import { requireAuth, signToken } from '../middleware/auth';
import { handler, ApiError, text } from '../middleware/handler';
import { demoOtp, jwtSecret, production, demoManagerEmail } from '../config/auth';
import { digest, linkOwner } from '../owners';

const router = Router();
const throttle = rateLimit({
  windowMs: 5 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many attempts. Try again in five minutes.' },
});
function contact(body: Record<string, unknown> = {}) {
  const value = text(body.email) || text(body.phone) || text(body.identifier);
  if (!value) throw new ApiError(400, 'Enter your registered phone or email.');
  return value.includes('@') ? { email: value.toLowerCase() } : { phone: value };
}

export async function profile(user: Account) {
  const { _id, name, email, phone, role, flatId, isVerified } = user;
  const flat = role === 'owner' ? await Flat.findById(flatId) : null;
  if (role === 'owner' && (!flat || flat.phone !== phone || (flat.email || null) !== (email || null)))
    throw new ApiError(401, 'Owner details have changed. Sign in again.');
  return { user: { _id, name, email, phone, role, flatId, isVerified }, flat };
}
export async function session(user: Account) {
  return { ...(await profile(user)), token: signToken(user) };
}

router.get(
  '/me',
  requireAuth,
  handler(async (req, res) => {
    res.json(await profile(req.user));
  }),
);

for (const role of ['manager', 'owner'] as const) {
  router.post(
    '/' + role + '/login',
    throttle,
    handler(async (req, res) => {
      const user = await User.findOne({ ...contact(req.body), role, isVerified: true }).select(
        '+passwordHash',
      );
      const password = req.body.password;
      if (
        !user?.passwordHash ||
        (production && role === 'manager' && user.email === demoManagerEmail) ||
        typeof password !== 'string' ||
        Buffer.byteLength(password) > 72 ||
        !(await bcrypt.compare(password, user.passwordHash))
      ) {
        throw new ApiError(401, 'Invalid login details.');
      }
      res.json(await session(user));
    }),
  );
}

const otpDigest = (id: string, otp: string) =>
  createHmac('sha256', jwtSecret)
    .update(id + ':' + otp)
    .digest('hex');

router.post(
  '/owner/request-otp',
  throttle,
  handler(async (req, res) => {
    if (!demoOtp) throw new ApiError(503, 'OTP delivery is not configured. Use an invitation or password.');
    const flat = await Flat.findOne(contact(req.body));
    if (!flat) throw new ApiError(404, 'No residence registered for this contact.');
    const user = await linkOwner(flat);
    const otp = String(randomInt(100000, 1000000));
    const result = await User.updateOne(
      { _id: user._id, sessionVersion: user.sessionVersion },
      {
        $set: {
          otpHash: otpDigest(user.id, otp),
          otpExpiresAt: new Date(Date.now() + 300000),
          otpAttempts: 0,
        },
      },
    );
    if (!result.matchedCount) throw new ApiError(409, 'Contact changed. Try again.');
    res.json({ devOtp: otp, expiresIn: 300 });
  }),
);

router.post(
  '/owner/verify-otp',
  throttle,
  handler(async (req, res) => {
    const otp = text(req.body.otp);
    if (!/^\d{6}$/.test(otp)) throw new ApiError(400, 'Enter the six-digit code.');
    const flat = await Flat.findOne(contact(req.body));
    const active = {
      role: 'owner',
      flatId: flat?._id,
      otpExpiresAt: { $gt: new Date() },
      otpAttempts: { $lt: 5 },
    };
    const owner = flat && (await User.findOne(active).select('+otpHash'));
    if (!owner?.otpHash) throw new ApiError(401, 'Invalid or expired code.');
    const filter = { ...active, _id: owner._id, otpHash: owner.otpHash };
    if (otpDigest(owner.id, otp) !== owner.otpHash) {
      await User.updateOne(filter, { $inc: { otpAttempts: 1 } });
      throw new ApiError(401, 'Invalid or expired code.');
    }
    const user = await User.findOneAndUpdate(
      filter,
      { $set: { isVerified: true }, $unset: { otpHash: 1, otpExpiresAt: 1 } },
      { new: true },
    );
    if (!user) throw new ApiError(401, 'Invalid or expired code.');
    res.json(await session(user));
  }),
);

router.post(
  '/owner/accept-invite',
  throttle,
  handler(async (req, res) => {
    const code = text(req.body.inviteCode);
    const password = req.body.newPassword;
    if (!code || typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password) > 72)
      throw new ApiError(
        400,
        'Enter an invitation and a password of at least 8 characters (maximum 72 bytes).',
      );
    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.findOneAndUpdate(
      { role: 'owner', inviteToken: digest(code), inviteExpiresAt: { $gt: new Date() } },
      {
        $set: { passwordHash, isVerified: true },
        $inc: { sessionVersion: 1 },
        $unset: { inviteToken: 1, inviteExpiresAt: 1, otpHash: 1, otpExpiresAt: 1 },
      },
      { new: true },
    );
    if (!user) throw new ApiError(401, 'Invalid or expired invitation.');
    res.json(await session(user));
  }),
);

export default router;
