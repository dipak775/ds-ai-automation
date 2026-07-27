import mongoose from 'mongoose';

const instituteProfileSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'default', unique: true },
    name: { type: String, required: true, trim: true },
    location: { type: String, required: true, trim: true },
    callNumber: { type: String, required: true, trim: true },
    whatsappNumber: { type: String, required: true, trim: true },
    email: { type: String, default: 'dscidqg@gmail.com', trim: true },
    rules: [{ type: String, trim: true }]
  },
  { timestamps: true }
);

export const InstituteProfile = mongoose.model('InstituteProfile', instituteProfileSchema);
