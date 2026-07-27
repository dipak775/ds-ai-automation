import mongoose from 'mongoose';

const safeSlugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const learningSubjectSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 180 },
    slug: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      unique: true,
      maxlength: 180,
      match: [safeSlugPattern, 'Slug must contain lowercase letters, numbers, and single hyphen separators only']
    },
    description: { type: String, default: '', trim: true, maxlength: 2000 },
    category: { type: String, default: '', trim: true, maxlength: 120 },
    active: { type: Boolean, default: true },
    order: { type: Number, default: 0, min: 0, validate: Number.isInteger }
  },
  { timestamps: true, collection: 'learningsubjects' }
);

learningSubjectSchema.index({ active: 1, order: 1, title: 1 });
learningSubjectSchema.index({ category: 1, active: 1 });

export const LearningSubject =
  mongoose.models.LearningSubject || mongoose.model('LearningSubject', learningSubjectSchema);
