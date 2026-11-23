import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { connectDB } from './config/db.js';
import { User } from './models/User.js';

dotenv.config();

async function seed() {
  if (process.env.NODE_ENV === 'production') throw new Error('Seeding is development-only');
  const email = String(process.env.DEV_ADMIN_EMAIL || '').toLowerCase();
  const password = process.env.DEV_ADMIN_PASSWORD || '';
  if (!email || password.length < 12) {
    throw new Error('DEV_ADMIN_EMAIL and DEV_ADMIN_PASSWORD (minimum 12 characters) are required');
  }
  await connectDB();

  const existing = await User.findOne({ email });

  if (!existing) {
    await User.create({ name: process.env.DEV_ADMIN_NAME || 'Development Admin', email, password, role: 'admin' });
    console.log('Admin user created');
  } else {
    console.log('Admin user already exists');
  }

  await mongoose.disconnect();
}

seed().catch(async (error) => {
  console.error(error);
  await mongoose.disconnect();
  process.exit(1);
});
