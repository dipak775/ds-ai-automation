import mongoose from 'mongoose';

const noteAssignmentSchema = new mongoose.Schema(
  {
    note: { type: mongoose.Schema.Types.ObjectId, ref: 'SharedNote', required: true, index: true },
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true, index: true },
    subject: { type: mongoose.Schema.Types.ObjectId, ref: 'LearningSubject', required: true, index: true },
    chapter: { type: mongoose.Schema.Types.ObjectId, ref: 'LearningChapter', required: true, index: true },
    active: { type: Boolean, default: true },
    assignedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    assignedAt: { type: Date, default: Date.now }
  },
  { timestamps: true, collection: 'noteassignments' }
);

noteAssignmentSchema.index({ note: 1, course: 1, subject: 1, chapter: 1 }, { unique: true });
noteAssignmentSchema.index({ course: 1, subject: 1, chapter: 1, active: 1 });

export const NoteAssignment =
  mongoose.models.NoteAssignment || mongoose.model('NoteAssignment', noteAssignmentSchema);
