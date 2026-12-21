import 'dotenv/config';
import { demoManagerEmail } from './config/auth';
import bcrypt from 'bcryptjs';
import { User } from './models/User';
import { Notice } from './models/Notice';
import { Expense } from './models/Expense';
import { linkOwner } from './owners';
import mongoose from 'mongoose';
import { connectDatabase } from './config/db';
import { Complaint, type ComplaintDocument } from './models/Complaint';
import { Flat, type FlatDocument } from './models/Flat';
import { Payment, type PaymentDocument } from './models/Payment';

const flats: (FlatDocument & { mode?: PaymentDocument['mode'] })[] = [
  { flatNumber: 'A-101', residentName: 'Rajesh Sharma', phone: '9876500101', monthlyFee: 3000, mode: 'UPI' },
  {
    flatNumber: 'A-102',
    residentName: 'Priya Kulkarni',
    phone: '9876500102',
    monthlyFee: 3500,
    mode: 'Bank Transfer',
  },
  { flatNumber: 'A-103', residentName: 'Amit Deshmukh', phone: '9876500103', monthlyFee: 2500 },
  { flatNumber: 'A-104', residentName: 'Sneha Patil', phone: '9876500104', monthlyFee: 4000, mode: 'Cash' },
  { flatNumber: 'B-201', residentName: 'Vikram Joshi', phone: '9876500201', monthlyFee: 4500, mode: 'Card' },
  { flatNumber: 'B-202', residentName: 'Neha Nair', phone: '9876500202', monthlyFee: 3200 },
  { flatNumber: 'B-203', residentName: 'Suresh Iyer', phone: '9876500203', monthlyFee: 3000, mode: 'UPI' },
  { flatNumber: 'B-204', residentName: 'Kavita Verma', phone: '9876500204', monthlyFee: 3800 },
];

const complaints: ComplaintDocument[] = [
  {
    flatNumber: 'A-103',
    category: 'Lift',
    description: 'The A-wing lift doors stick on the first floor.',
    priority: 'High',
    status: 'In Progress',
  },
  {
    flatNumber: 'B-202',
    category: 'Water Tank',
    description: 'The overhead tank overflows during the morning refill.',
    priority: 'High',
    status: 'Open',
  },
  {
    flatNumber: 'B-203',
    category: 'Electricity',
    description: 'The second-floor corridor lights flicker after sunset.',
    priority: 'Medium',
    status: 'Resolved',
  },
  {
    flatNumber: 'A-104',
    category: 'Plumbing',
    description: 'The kitchen drain pipe is leaking into the service duct.',
    priority: 'Medium',
    status: 'In Progress',
  },
  {
    flatNumber: 'A-102',
    category: 'Cleaning',
    description: 'Please clear the dry leaves near the A-wing entrance.',
    priority: 'Low',
    status: 'Resolved',
  },
  {
    flatNumber: 'B-204',
    category: 'Other',
    description: 'The visitor parking sign near the main gate is loose.',
    priority: 'Low',
    status: 'Open',
  },
];

async function seed(): Promise<void> {
  if (process.env.NODE_ENV === 'production') throw new Error('Demo seeding is disabled in production.');
  await connectDatabase();
  await Promise.all([Flat.init(), User.init(), Payment.init()]);
  const email = demoManagerEmail;
  const password = 'HavenDemo!2026';
  const manager = await User.findOneAndUpdate(
    { role: 'manager', email },
    {
      $setOnInsert: {
        name: 'Residence Manager',
        phone: '9876500000',
        passwordHash: await bcrypt.hash(password, 12),
        isVerified: true,
      },
    },
    { upsert: true, new: true },
  ).select('+passwordHash');
  if (manager.passwordHash && (await bcrypt.compare(password, manager.passwordHash))) {
    console.log('Demo manager — ' + email + ' / ' + password);
  }
  const createdBy = manager._id;
  for (const notice of [
    {
      title: 'Water tank cleaning',
      message: 'Water supply will pause on Saturday from 10 am to noon. Please store water in advance.',
      priority: 'Urgent',
    },
    {
      title: 'Society meeting',
      message: 'Join us in the clubhouse on Sunday at 5 pm to discuss the garden and parking plan.',
      priority: 'Normal',
    },
  ]) {
    await Notice.updateOne({ createdBy, title: notice.title }, { $setOnInsert: notice }, { upsert: true });
  }
  for (const expense of [
    { title: 'Lift service', category: 'Repairs', amount: 4800 },
    { title: 'Common area electricity', category: 'Utilities', amount: 3200 },
    { title: 'Cleaning supplies', category: 'Housekeeping', amount: 1250 },
  ]) {
    await Expense.updateOne(
      { createdBy, title: expense.title },
      { $setOnInsert: { ...expense, date: new Date() } },
      { upsert: true },
    );
  }
  const paidAt = new Date();
  const month = paidAt.getMonth() + 1;
  const year = paidAt.getFullYear();
  let addedFlats = 0;
  let addedPayments = 0;
  let addedComplaints = 0;

  for (const { mode, ...resident } of flats) {
    const { flatNumber } = resident;
    const email = flatNumber.toLowerCase() + '@haven.local';
    const result = await Flat.updateOne(
      { flatNumber },
      { $setOnInsert: { ...resident, email } },
      { upsert: true },
    );
    addedFlats += result.upsertedCount;

    // Never attach demo records to an unrelated resident with the same flat number.
    const flat = await Flat.findOne({
      flatNumber,
      phone: resident.phone,
      residentName: resident.residentName,
    });
    if (!flat) {
      console.warn(`Skipping occupied flat ${flatNumber}.`);
      continue;
    }
    if (mode) {
      const payment = await Payment.updateOne(
        { flatId: flat._id, month, year },
        { $setOnInsert: { amount: flat.monthlyFee, mode, paidAt } },
        { upsert: true, runValidators: true },
      );
      addedPayments += payment.upsertedCount;
    }
    for (const complaint of complaints.filter((item) => item.flatNumber === flatNumber)) {
      const { category, description } = complaint;
      const created = await Complaint.updateOne(
        { flatNumber, category, description },
        { $setOnInsert: { ...complaint, createdAt: paidAt, updatedAt: paidAt } },
        { upsert: true, runValidators: true, timestamps: false },
      );
      addedComplaints += created.upsertedCount;
    }
  }
  // Link legacy records once. Stable ids prevent leaks when a flat is renumbered.
  for (const flat of await Flat.find()) {
    await linkOwner(flat);
    await Complaint.updateMany(
      { flatNumber: flat.flatNumber, flatId: { $exists: false } },
      { $set: { flatId: flat._id } },
      { timestamps: false },
    );
  }
  console.log(
    `Added ${addedFlats} flats, ${addedPayments} payments (${month}/${year}), ${addedComplaints} complaints.`,
  );
}

seed()
  .finally(() => mongoose.disconnect())
  .catch((error: unknown) => {
    console.error('Seed failed:', error instanceof Error ? error.name : 'Unknown error');
    process.exitCode = 1;
  });
