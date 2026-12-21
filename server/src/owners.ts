import { createHash, randomBytes } from 'node:crypto';
import { type HydratedDocument } from 'mongoose';
import { type FlatDocument } from './models/Flat';
import { User } from './models/User';
import { clientUrl, production } from './config/auth';
import { ApiError } from './middleware/handler';

type Residence = HydratedDocument<FlatDocument>;
export const digest = (code: string) => createHash('sha256').update(code).digest('hex');

export async function linkOwner(flat: Residence) {
  const filter = { role: 'owner', flatId: flat._id };
  const previous = await User.findOne(filter);
  const contactChanged =
    previous && (flat.phone !== previous.phone || (flat.email ?? null) !== (previous.email ?? null));
  const profile = { name: flat.residentName, phone: flat.phone, email: flat.email || null };
  const user = await User.findOneAndUpdate(
    filter,
    {
      $set: profile,
      ...(contactChanged
        ? {
            $inc: { sessionVersion: 1 },
            $unset: { otpHash: 1, otpExpiresAt: 1, inviteToken: 1, inviteExpiresAt: 1, passwordHash: 1 },
          }
        : {}),
    },
    { upsert: true, new: true, runValidators: true },
  );
  return user;
}

export async function issueInvite(flat: Residence) {
  const user = await linkOwner(flat);
  const inviteCode = randomBytes(24).toString('hex');
  const inviteLink = clientUrl + '/#invite=' + inviteCode;
  const inviteExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const issued = await User.updateOne(
    { _id: user._id, sessionVersion: user.sessionVersion },
    { $set: { inviteToken: digest(inviteCode), inviteExpiresAt } },
  );
  if (!issued.matchedCount) throw new ApiError(409, 'Contact changed. Request another invitation.');
  if (!production) console.log('Haven invite for ' + flat.flatNumber + ' — ' + inviteLink);
  return { inviteCode, inviteLink, inviteExpiresAt };
}
