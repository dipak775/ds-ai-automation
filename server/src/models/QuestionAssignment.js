import mongoose from 'mongoose';

const questionAssignmentSchema = new mongoose.Schema(
  {
    question: { type: mongoose.Schema.Types.ObjectId, ref: 'SharedQuestion', required: true, index: true },
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true, index: true },
    subject: { type: mongoose.Schema.Types.ObjectId, ref: 'LearningSubject', required: true, index: true },
    chapter: { type: mongoose.Schema.Types.ObjectId, ref: 'LearningChapter', required: true, index: true },
    active: { type: Boolean, default: true },
    assignedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    assignedAt: { type: Date, default: Date.now }
  },
  { timestamps: true, collection: 'questionassignments' }
);

questionAssignmentSchema.index({ question: 1, course: 1, subject: 1, chapter: 1 }, { unique: true });
questionAssignmentSchema.index({ course: 1, subject: 1, chapter: 1, active: 1 });

export const QuestionAssignment =
  mongoose.models.QuestionAssignment || mongoose.model('QuestionAssignment', questionAssignmentSchema);
