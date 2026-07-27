import mongoose from 'mongoose';

const courseModuleSchema = new mongoose.Schema(
  {
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    description: { type: String, default: '', trim: true, maxlength: 2000 },
    order: { type: Number, default: 0 },
    active: { type: Boolean, default: true }
  },
  { timestamps: true }
);

courseModuleSchema.index({ course: 1, order: 1 });
courseModuleSchema.index({ course: 1, title: 1 }, { unique: true });
courseModuleSchema.index({ course: 1, active: 1 });

export const CourseModule = mongoose.model('CourseModule', courseModuleSchema);
