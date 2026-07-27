import mongoose from 'mongoose';

const chapterSchema = new mongoose.Schema(
  {
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
    module: { type: mongoose.Schema.Types.ObjectId, ref: 'CourseModule', required: true },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    description: { type: String, default: '', trim: true, maxlength: 2000 },
    order: { type: Number, default: 0 },
    active: { type: Boolean, default: true }
  },
  { timestamps: true }
);

chapterSchema.index({ course: 1, module: 1, order: 1 });
chapterSchema.index({ module: 1, title: 1 }, { unique: true });
chapterSchema.index({ module: 1, active: 1 });

export const Chapter = mongoose.model('Chapter', chapterSchema);
