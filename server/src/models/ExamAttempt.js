import mongoose from 'mongoose';

const examAttemptSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
    enrollment: { type: mongoose.Schema.Types.ObjectId, ref: 'Enrollment', required: true },
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
    module: { type: mongoose.Schema.Types.ObjectId, ref: 'CourseModule' },
    chapter: { type: mongoose.Schema.Types.ObjectId, ref: 'Chapter' },
    canonicalSubject: { type: mongoose.Schema.Types.ObjectId, ref: 'LearningSubject' },
    canonicalChapter: { type: mongoose.Schema.Types.ObjectId, ref: 'LearningChapter' },
    questionIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Question', required: true }],
    answerSnapshot: {
      type: [
        {
          questionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Question', required: true },
          correctOption: { type: Number, required: true },
          marks: { type: Number, required: true, min: 1 }
        }
      ],
      default: undefined,
      select: false
    },
    presentationSnapshot: {
      type: [
        {
          questionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Question', required: true },
          questionText: { type: String, required: true },
          options: [{ type: String, required: true }],
          marks: { type: Number, required: true, min: 1 }
        }
      ],
      default: undefined,
      select: false
    },
    status: { type: String, enum: ['InProgress', 'Submitted', 'Expired'], default: 'InProgress' },
    startedAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, required: true },
    submittedAt: { type: Date },
    score: { type: Number, default: 0, min: 0 },
    totalMarks: { type: Number, default: 0, min: 0 }
  },
  { timestamps: true }
);

examAttemptSchema.index({ student: 1, course: 1, createdAt: -1 });
examAttemptSchema.index({ enrollment: 1, status: 1 });
examAttemptSchema.index({ expiresAt: 1 });
examAttemptSchema.index({ student: 1, course: 1, module: 1, chapter: 1, status: 1 });
examAttemptSchema.index(
  { student: 1, course: 1, module: 1, chapter: 1 },
  { unique: true, partialFilterExpression: { status: 'InProgress' } }
);

for (const field of ['student', 'enrollment', 'course', 'module', 'chapter', 'canonicalSubject', 'canonicalChapter', 'questionIds', 'answerSnapshot', 'presentationSnapshot', 'startedAt']) {
  examAttemptSchema.path(field)?.immutable(true);
}

export const ExamAttempt = mongoose.model('ExamAttempt', examAttemptSchema);
