import mongoose from 'mongoose';

export async function connectDatabase(): Promise<void> {
  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) {
    throw new Error('MONGO_URI is required to connect to MongoDB.');
  }

  await mongoose.connect(mongoUri, process.env.VERCEL ? { maxPoolSize: 5, serverSelectionTimeoutMS: 8000 } : {});
}
