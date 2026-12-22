import mongoose from 'mongoose';

// What students asked the AI tutor. Unanswered questions show the institute which topics are
// missing from the notes. Auto-deleted after 180 days to keep the collection small.
const tutorQuestionSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
    question: { type: String, required: true, maxlength: 400 },
    answered: { type: Boolean, default: false },
    mode: { type: String, enum: ['llm', 'notes', 'none'], default: 'none' }
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

tutorQuestionSchema.index({ course: 1, answered: 1, createdAt: -1 });
tutorQuestionSchema.index({ student: 1, createdAt: -1 });
tutorQuestionSchema.index({ createdAt: 1 }, { expireAfterSeconds: 180 * 24 * 60 * 60 });

export const TutorQuestion = mongoose.models.TutorQuestion || mongoose.model('TutorQuestion', tutorQuestionSchema);
