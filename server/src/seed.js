import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { connectDB } from './config/db.js';
import { User } from './models/User.js';

dotenv.config();

async function seed() {
  await connectDB();

  const email = 'admin@dsinstitute.com';
  const existing = await User.findOne({ email });

  if (!existing) {
    await User.create({ name: 'DS Admin', email, password: 'admin123', role: 'admin' });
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
