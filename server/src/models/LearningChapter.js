import mongoose from 'mongoose';

const safeSlugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const learningChapterSchema = new mongoose.Schema(
  {
    subject: { type: mongoose.Schema.Types.ObjectId, ref: 'LearningSubject', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    slug: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 180,
      match: [safeSlugPattern, 'Slug must contain lowercase letters, numbers, and single hyphen separators only']
    },
    description: { type: String, default: '', trim: true, maxlength: 2000 },
    active: { type: Boolean, default: true },
    order: { type: Number, default: 0, min: 0, validate: Number.isInteger }
  },
  { timestamps: true, collection: 'learningchapters' }
);

learningChapterSchema.index({ subject: 1, slug: 1 }, { unique: true });
learningChapterSchema.index({ subject: 1, active: 1, order: 1, title: 1 });

export const LearningChapter =
  mongoose.models.LearningChapter || mongoose.model('LearningChapter', learningChapterSchema);
