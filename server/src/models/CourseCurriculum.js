import mongoose from 'mongoose';

const courseCurriculumSchema = new mongoose.Schema(
  {
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true, index: true },
    subject: { type: mongoose.Schema.Types.ObjectId, ref: 'LearningSubject', required: true, index: true },
    chapter: { type: mongoose.Schema.Types.ObjectId, ref: 'LearningChapter', required: true, index: true },
    active: { type: Boolean, default: true },
    subjectOrder: { type: Number, default: 0, min: 0, validate: Number.isInteger },
    chapterOrder: { type: Number, default: 0, min: 0, validate: Number.isInteger },
    assignedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    assignedAt: { type: Date, default: Date.now }
  },
  { timestamps: true, collection: 'coursecurriculums' }
);

courseCurriculumSchema.index({ course: 1, subject: 1, chapter: 1 }, { unique: true });
courseCurriculumSchema.index({ course: 1, active: 1, subjectOrder: 1, chapterOrder: 1 });
courseCurriculumSchema.index({ course: 1, subject: 1, active: 1, subjectOrder: 1, chapterOrder: 1 });

// Later controllers must verify that the Course exists, the Chapter belongs to
// the Subject, Subject/Chapter are active when assigning, and duplicate
// assignment errors are handled intentionally.
export const CourseCurriculum =
  mongoose.models.CourseCurriculum || mongoose.model('CourseCurriculum', courseCurriculumSchema);
