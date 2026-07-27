import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { connectDB } from './config/db.js';
import { User } from './models/User.js';

dotenv.config();

const admin = {
  name: 'Admin',
  email: 'admin@dscomputer.com',
  password: 'admin123',
  role: 'admin'
};

async function seedAdmin() {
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
