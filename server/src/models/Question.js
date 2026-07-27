import mongoose from 'mongoose';

const questionSchema = new mongoose.Schema(
  {
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
    module: { type: mongoose.Schema.Types.ObjectId, ref: 'CourseModule', required: true },
    chapter: { type: mongoose.Schema.Types.ObjectId, ref: 'Chapter', required: true },
    questionText: { type: String, required: true, trim: true, maxlength: 3000 },
    options: {
      type: [{ type: String, required: true, trim: true }],
      validate: {
        validator(options) {
          if (!Array.isArray(options) || options.length < 2 || options.length > 6) return false;
          const cleaned = options.map((option) => String(option || '').trim()).filter(Boolean);
          return cleaned.length === options.length && new Set(cleaned.map((option) => option.toLowerCase())).size === cleaned.length;
        },
        message: 'Questions require 2 to 6 distinct non-empty options'
      }
    },
    correctOption: {
      type: Number,
      required: true,
      select: false,
      validate: {
        validator(value) {
          return Number.isInteger(value) && value >= 0 && Array.isArray(this.options) && value < this.options.length;
        },
        message: 'Correct option must reference an existing option'
      }
    },
    explanation: { type: String, default: '', trim: true, maxlength: 5000, select: false },
    marks: { type: Number, default: 1, min: 1, max: 100 },
    active: { type: Boolean, default: true }
  },
  { timestamps: true }
);

questionSchema.index({ course: 1, module: 1, chapter: 1, active: 1 });
questionSchema.index({ chapter: 1, active: 1 });
questionSchema.index({ course: 1, module: 1, chapter: 1, createdAt: -1 });

export const Question = mongoose.model('Question', questionSchema);
