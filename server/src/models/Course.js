import mongoose from 'mongoose';

const courseSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    name: { type: String, trim: true },
    duration: { type: String, required: true, trim: true },
    fee: { type: Number, required: true, min: 0 },
    category: { type: String, default: 'Computer Application', trim: true },
    mode: { type: String, default: 'Offline', trim: true },
    certificate: { type: String, default: 'Yes', trim: true },
    active: { type: Boolean, default: true },
    description: { type: String, default: '', trim: true },
    slug: { type: String, trim: true, lowercase: true, unique: true, sparse: true },
    publicVisible: { type: Boolean, default: true },
    featured: { type: Boolean, default: false },
    publicOrder: { type: Number, default: 0, min: -10000, max: 10000 },
    shortDescription: { type: String, default: '', trim: true, maxlength: 300 },
    thumbnail: { type: String, default: '', trim: true },
    thumbnailUrl: { type: String, default: '', trim: true },
    highlights: [{ type: String, trim: true }],
    syllabus: [{ type: String, trim: true }],
    status: { type: String, enum: ['Active', 'Inactive'], default: 'Active' }
  },
  { timestamps: true }
);

export const Course = mongoose.model('Course', courseSchema);
