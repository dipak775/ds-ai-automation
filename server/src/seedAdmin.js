import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { connectDB } from './config/db.js';
import { User } from './models/User.js';

dotenv.config();

if (process.env.NODE_ENV === 'production') throw new Error('Admin seeding is development-only');

const admin = {
  name: process.env.DEV_ADMIN_NAME || 'Development Admin',
  email: String(process.env.DEV_ADMIN_EMAIL || '').toLowerCase(),
  password: process.env.DEV_ADMIN_PASSWORD || '',
  role: 'admin'
};

async function seedAdmin() {
  if (!admin.email || admin.password.length < 12) {
    throw new Error('DEV_ADMIN_EMAIL and DEV_ADMIN_PASSWORD (minimum 12 characters) are required');
  }
  await connectDB();

  const existingAdmin = await User.findOne({ email: admin.email });

  if (existingAdmin) {
    console.log(`Admin user already exists: ${admin.email}`);
    return;
  }

  await User.create(admin);
  console.log(`Admin user created: ${admin.email}`);
}

seedAdmin()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
