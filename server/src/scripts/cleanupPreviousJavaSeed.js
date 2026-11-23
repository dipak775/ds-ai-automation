import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { CourseCurriculum } from '../models/CourseCurriculum.js';
import { LearningChapter } from '../models/LearningChapter.js';
import { LearningSubject } from '../models/LearningSubject.js';
import { NoteAssignment } from '../models/NoteAssignment.js';
import { QuestionAssignment } from '../models/QuestionAssignment.js';
import { SharedNote } from '../models/SharedNote.js';
import { SharedQuestion } from '../models/SharedQuestion.js';

dotenv.config();
const apply = process.argv.includes('--apply');
const testMode = process.argv.includes('--test');
const PROTECTED_COURSE_ID = '6a52636e9b638bea8bf9bc98';
const OBSERVED_SUBJECT_ID = '6a69d2e3754768feddae7b9d';
const EXPECTED_SUBJECT_TITLE = 'Java Programming';
const SEED_TIME_WINDOW_MS = 30 * 60 * 1000;

function localDatabase(uri) {
  return /^mongodb:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//i.test(String(uri || ''));
}

async function main() {
  const uri = testMode ? process.env.MONGO_URI_TEST : process.env.MONGO_URI;
  if (testMode && !uri) throw new Error('MONGO_URI_TEST is required in --test mode');
  if (testMode && !/\/ds_ai_content_assignment_test(?:\?|$)/.test(uri)) throw new Error('MONGO_URI_TEST must target ds_ai_content_assignment_test');
  if (!localDatabase(uri)) throw new Error('BLOCKED: cleanup is restricted to a local MongoDB URI');
  process.env.MONGO_URI = uri;
  await connectDB();
  const subject = mongoose.Types.ObjectId.isValid(OBSERVED_SUBJECT_ID)
    ? await LearningSubject.findById(OBSERVED_SUBJECT_ID).select('_id title slug createdAt')
    : null;
  const identityMatches = subject?.title?.trim() === EXPECTED_SUBJECT_TITLE;
  const allChapters = subject ? await LearningChapter.find({ subject: subject._id }).select('_id title slug subject createdAt') : [];
  const allChapterIds = allChapters.map((item) => item._id);
  const [allNotes, allQuestions, allCurricula] = await Promise.all([
    SharedNote.find({ chapter: { $in: allChapterIds } }).select('_id title chapter createdAt'),
    SharedQuestion.find({ chapter: { $in: allChapterIds } }).select('_id questionText chapter createdAt'),
    CourseCurriculum.find({ subject: OBSERVED_SUBJECT_ID, chapter: { $in: allChapterIds } }).select('_id course subject chapter createdAt')
  ]);
  const nearSeedTime = (record) => identityMatches && subject?.createdAt && record.createdAt &&
    Math.abs(new Date(record.createdAt).getTime() - new Date(subject.createdAt).getTime()) <= SEED_TIME_WINDOW_MS;
  const protectedCourseChapterIds = new Set(allCurricula.filter((row) => String(row.course) === PROTECTED_COURSE_ID && nearSeedTime(row)).map((row) => String(row.chapter)));
  const chapters = allChapters.filter((row) => nearSeedTime(row) && protectedCourseChapterIds.has(String(row._id)));
  const chapterIds = chapters.map((item) => item._id);
  const chapterSet = new Set(chapterIds.map(String));
  const notes = allNotes.filter((row) => chapterSet.has(String(row.chapter)) && nearSeedTime(row));
  const questions = allQuestions.filter((row) => chapterSet.has(String(row.chapter)) && nearSeedTime(row));
  const curricula = allCurricula.filter((row) => chapterSet.has(String(row.chapter)) && String(row.course) === PROTECTED_COURSE_ID && nearSeedTime(row));
  const manual = {
    LearningChapter: allChapters.filter((row) => !chapterSet.has(String(row._id))).map((row) => row._id),
    SharedNote: allNotes.filter((row) => !notes.some((candidate) => String(candidate._id) === String(row._id))).map((row) => row._id),
    SharedQuestion: allQuestions.filter((row) => !questions.some((candidate) => String(candidate._id) === String(row._id))).map((row) => row._id),
    CourseCurriculum: allCurricula.filter((row) => !curricula.some((candidate) => String(candidate._id) === String(row._id))).map((row) => row._id)
  };
  const noteIds = notes.map((item) => item._id);
  const questionIds = questions.map((item) => item._id);
  const [noteAssignments, questionAssignments] = await Promise.all([
    NoteAssignment.find({ note: { $in: noteIds } }).select('_id note course subject chapter'),
    QuestionAssignment.find({ question: { $in: questionIds } }).select('_id question course subject chapter')
  ]);
  const report = {
    mode: apply ? 'apply' : 'dry-run',
    protected: { courseId: PROTECTED_COURSE_ID, courseWillNeverBeDeleted: true },
    identification: {
      rule: 'Requires exact subject id + exact title + seed-time window + exact protected-course curriculum marker',
      markers: { subjectId: OBSERVED_SUBJECT_ID, subjectTitle: EXPECTED_SUBJECT_TITLE, courseId: PROTECTED_COURSE_ID, seedTimeWindowMinutes: 30 },
      identityMatches,
      subject: subject ? { id: subject._id, title: subject.title, slug: subject.slug, createdAt: subject.createdAt } : null
    },
    warning: Object.values(manual).some((ids) => ids.length)
      ? 'WARNING: manually created or marker-mismatched content exists under the target Subject and is protected from cleanup.'
      : '',
    protectedManualRecords: manual,
    collections: {
      LearningSubject: subject && identityMatches && !Object.values(manual).some((ids) => ids.length) ? [subject._id] : [],
      LearningChapter: chapterIds,
      SharedNote: noteIds,
      SharedQuestion: questionIds,
      CourseCurriculum: curricula.map((item) => item._id),
      NoteAssignment: noteAssignments.map((item) => item._id),
      QuestionAssignment: questionAssignments.map((item) => item._id)
    }
  };
  console.log(JSON.stringify(report, null, 2));
  if (apply && subject && identityMatches) {
    // Exact-id deletion order protects unrelated students, enrollments, exams,
    // results, courses, subjects, and content.
    await QuestionAssignment.deleteMany({ _id: { $in: report.collections.QuestionAssignment } });
    await NoteAssignment.deleteMany({ _id: { $in: report.collections.NoteAssignment } });
    await CourseCurriculum.deleteMany({ _id: { $in: report.collections.CourseCurriculum } });
    await SharedQuestion.deleteMany({ _id: { $in: questionIds } });
    await SharedNote.deleteMany({ _id: { $in: noteIds } });
    await LearningChapter.deleteMany({ _id: { $in: chapterIds } });
    if (report.collections.LearningSubject.length) await LearningSubject.deleteOne({ _id: subject._id });
  }
  await mongoose.disconnect();
}

main().catch(async (error) => {
  console.error(error.message);
  await mongoose.disconnect();
  process.exitCode = 1;
});
