import mongoose from 'mongoose';

const examChapterMappingSchema = new mongoose.Schema(
  {
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true, index: true },
    subject: { type: mongoose.Schema.Types.ObjectId, ref: 'LearningSubject', required: true, index: true },
    learningChapter: { type: mongoose.Schema.Types.ObjectId, ref: 'LearningChapter', required: true, index: true },
    module: { type: mongoose.Schema.Types.ObjectId, ref: 'CourseModule', required: true, index: true },
    legacyChapter: { type: mongoose.Schema.Types.ObjectId, ref: 'Chapter', required: true, index: true },
    active: { type: Boolean, default: true },
    mappedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
  },
  { timestamps: true, collection: 'examchaptermappings' }
);

examChapterMappingSchema.index(
  { course: 1, subject: 1, learningChapter: 1 },
  { unique: true, partialFilterExpression: { active: true }, name: 'unique_active_canonical_exam_mapping' }
);
examChapterMappingSchema.index(
  { course: 1, module: 1, legacyChapter: 1 },
  { unique: true, partialFilterExpression: { active: true }, name: 'unique_active_legacy_exam_mapping' }
);
examChapterMappingSchema.index({ course: 1, active: 1, updatedAt: -1 });

export const ExamChapterMapping =
  mongoose.models.ExamChapterMapping || mongoose.model('ExamChapterMapping', examChapterMappingSchema);
