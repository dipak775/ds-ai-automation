import mongoose from 'mongoose';

const resultSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
    enrollment: { type: mongoose.Schema.Types.ObjectId, ref: 'Enrollment', required: true },
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
    examAttempt: { type: mongoose.Schema.Types.ObjectId, ref: 'ExamAttempt', required: true, unique: true },
    score: { type: Number, required: true, min: 0 },
    totalMarks: { type: Number, required: true, min: 0 },
    percentage: { type: Number, required: true, min: 0, max: 100 },
    status: { type: String, enum: ['Passed', 'Failed'], required: true },
    submittedAt: { type: Date, default: Date.now }
  },
  { timestamps: true }
);

resultSchema.index({ student: 1, course: 1, submittedAt: -1 });
resultSchema.index({ enrollment: 1, submittedAt: -1 });
resultSchema.index({ status: 1, submittedAt: -1 });
resultSchema.index({ student: 1, submittedAt: -1 });

export const Result = mongoose.model('Result', resultSchema);
