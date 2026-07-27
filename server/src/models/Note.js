import mongoose from 'mongoose';

const noteSchema = new mongoose.Schema(
  {
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
    module: { type: mongoose.Schema.Types.ObjectId, ref: 'CourseModule', required: true },
    chapter: { type: mongoose.Schema.Types.ObjectId, ref: 'Chapter', required: true },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    content: { type: String, default: '', trim: true },
    order: { type: Number, default: 0 },
    published: { type: Boolean, default: false }
  },
  { timestamps: true }
);

noteSchema.index({ course: 1, module: 1, chapter: 1, order: 1 });
noteSchema.index({ chapter: 1, published: 1 });

export const Note = mongoose.model('Note', noteSchema);
