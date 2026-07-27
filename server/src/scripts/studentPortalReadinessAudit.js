import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { Chapter } from '../models/Chapter.js';
import { Course } from '../models/Course.js';
import { CourseModule } from '../models/CourseModule.js';
import { Enrollment } from '../models/Enrollment.js';
import { ExamAttempt } from '../models/ExamAttempt.js';
import { Note } from '../models/Note.js';
import { Payment } from '../models/Payment.js';
import { Question } from '../models/Question.js';
import { Result } from '../models/Result.js';
import { Student } from '../models/Student.js';
import { StudentAccount } from '../models/StudentAccount.js';

dotenv.config();

const now = new Date();
let auditCompleted = false;

process.on('uncaughtException', (error) => {
  if (auditCompleted && error.name === 'MongoPoolClosedError') {
    process.exit(0);
  }
  const detail = [error.name, error.code].filter(Boolean).join('/');
  console.error(`AUDIT_FAILED: Read-only audit could not complete${detail ? ` (${detail})` : ''}`);
  process.exit(1);
});

async function count(model, filter = {}) {
  return model.countDocuments(filter);
}

async function firstAggregateValue(model, pipeline, field, fallback = 0) {
  const [row] = await model.aggregate(pipeline);
  return row?.[field] || fallback;
}

async function groupedStatusCounts(model, field, values) {
  const rows = await model.aggregate([
    { $group: { _id: `$${field}`, count: { $sum: 1 } } }
  ]);
  const output = Object.fromEntries(values.map((value) => [value, 0]));
  rows.forEach((row) => {
    if (Object.prototype.hasOwnProperty.call(output, row._id)) output[row._id] = row.count;
  });
  return output;
}

async function phoneStats() {
  const rows = await Student.find({}, { phone: 1, _id: 0 }).lean();
  const counts = new Map();
  let withPhone = 0;
  let invalidOrMissing = 0;

  rows.forEach((row) => {
    const value = String(row.phone || '');
    if (value.trim()) withPhone += 1;
    const normalized = value.replace(/\D/g, '');
    if (normalized.length !== 10) {
      invalidOrMissing += 1;
      return;
    }
    counts.set(normalized, (counts.get(normalized) || 0) + 1);
  });

  let duplicateGroupCount = 0;
  let duplicateAffectedRecordCount = 0;
  counts.forEach((countValue) => {
    if (countValue > 1) {
      duplicateGroupCount += 1;
      duplicateAffectedRecordCount += countValue;
    }
  });

  return {
    withPhone,
    invalidOrMissing,
    duplicateGroupCount,
    duplicateAffectedRecordCount
  };
}

async function readinessLogin() {
  const accounts = await StudentAccount.find({ status: 'Active' }, { student: 1, _id: 0 }).lean();
  if (!accounts.length) return false;
  const studentIds = accounts.map((account) => account.student).filter(Boolean);
  return count(Student, { _id: { $in: studentIds }, status: 'Active' }).then((value) => value > 0);
}

async function readinessNotes() {
  const enrollments = await Enrollment.find({
    status: 'Active',
    notesEnabled: true,
    $and: [
      { $or: [{ accessStartDate: { $exists: false } }, { accessStartDate: null }, { accessStartDate: { $lte: now } }] },
      { $or: [{ accessEndDate: { $exists: false } }, { accessEndDate: null }, { accessEndDate: { $gte: now } }] }
    ]
  }, { course: 1, _id: 0 }).lean();
  if (!enrollments.length) return false;
  const courseIds = enrollments.map((enrollment) => enrollment.course).filter(Boolean);
  return count(Note, { course: { $in: courseIds }, published: true }).then((value) => value > 0);
}

async function readinessExam() {
  const enrollments = await Enrollment.find({
    status: 'Active',
    examEnabled: true,
    $and: [
      { $or: [{ accessStartDate: { $exists: false } }, { accessStartDate: null }, { accessStartDate: { $lte: now } }] },
      { $or: [{ accessEndDate: { $exists: false } }, { accessEndDate: null }, { accessEndDate: { $gte: now } }] }
    ]
  }, { course: 1, _id: 0 }).lean();
  if (!enrollments.length) return false;
  const courseIds = enrollments.map((enrollment) => enrollment.course).filter(Boolean);
  return count(Question, { course: { $in: courseIds }, active: true }).then((value) => value > 0);
}

async function runAudit() {
  if (!process.env.MONGO_URI) throw new Error('MONGO_URI is required');

  await mongoose.connect(process.env.MONGO_URI);

  const [
    studentCount,
    activeStudentCount,
    studentsWithCourseIdCount,
    studentsMissingCourseIdCount,
    phoneAudit,
    courseCount,
    activeCourseCount,
    paymentCount,
    studentAccountCount,
    activeStudentAccountCount,
    disabledStudentAccountCount,
    enrollmentCount,
    activeEnrollmentCount,
    enrollmentStatusCounts,
    courseModuleCount,
    activeCourseModuleCount,
    chapterCount,
    activeChapterCount,
    noteCount,
    publishedNoteCount,
    questionCount,
    activeQuestionCount,
    examAttemptStatusCounts,
    resultCount,
    resultWithoutAttemptCount,
    accountWithoutStudentCount,
    enrollmentWithoutStudentCount,
    enrollmentWithoutCourseCount,
    duplicateAccountStudentGroups,
    duplicateEnrollmentGroups
  ] = await Promise.all([
    count(Student),
    count(Student, { status: 'Active' }),
    count(Student, { courseId: { $exists: true, $ne: null } }),
    count(Student, { $or: [{ courseId: { $exists: false } }, { courseId: null }] }),
    phoneStats(),
    count(Course),
    count(Course, { status: 'Active', active: { $ne: false } }),
    count(Payment),
    count(StudentAccount),
    count(StudentAccount, { status: 'Active' }),
    count(StudentAccount, { status: 'Disabled' }),
    count(Enrollment),
    count(Enrollment, { status: 'Active' }),
    groupedStatusCounts(Enrollment, 'status', ['Revoked', 'Suspended', 'Expired']),
    count(CourseModule),
    count(CourseModule, { active: true }),
    count(Chapter),
    count(Chapter, { active: true }),
    count(Note),
    count(Note, { published: true }),
    count(Question),
    count(Question, { active: true }),
    groupedStatusCounts(ExamAttempt, 'status', ['InProgress', 'Submitted', 'Expired']),
    count(Result),
    firstAggregateValue(Result, [
      { $lookup: { from: ExamAttempt.collection.name, localField: 'examAttempt', foreignField: '_id', as: 'attemptMatch' } },
      { $match: { attemptMatch: { $size: 0 } } },
      { $count: 'count' }
    ], 'count'),
    firstAggregateValue(StudentAccount, [
      { $lookup: { from: Student.collection.name, localField: 'student', foreignField: '_id', as: 'studentMatch' } },
      { $match: { studentMatch: { $size: 0 } } },
      { $count: 'count' }
    ], 'count'),
    firstAggregateValue(Enrollment, [
      { $lookup: { from: Student.collection.name, localField: 'student', foreignField: '_id', as: 'studentMatch' } },
      { $match: { studentMatch: { $size: 0 } } },
      { $count: 'count' }
    ], 'count'),
    firstAggregateValue(Enrollment, [
      { $lookup: { from: Course.collection.name, localField: 'course', foreignField: '_id', as: 'courseMatch' } },
      { $match: { courseMatch: { $size: 0 } } },
      { $count: 'count' }
    ], 'count'),
    firstAggregateValue(StudentAccount, [
      { $group: { _id: '$student', count: { $sum: 1 } } },
      { $match: { count: { $gt: 1 } } },
      { $count: 'groups' }
    ], 'groups'),
    firstAggregateValue(Enrollment, [
      { $group: { _id: { student: '$student', course: '$course' }, count: { $sum: 1 } } },
      { $match: { count: { $gt: 1 } } },
      { $count: 'groups' }
    ], 'groups')
  ]);

  const [readyLogin, readyNotes, readyExam] = await Promise.all([
    readinessLogin(),
    readinessNotes(),
    readinessExam()
  ]);

  const output = {
    centralBusinessData: {
      studentCount,
      activeStudentCount,
      studentsWithCourseIdCount,
      studentsMissingCourseIdCount,
      studentsWithPhoneCount: phoneAudit.withPhone,
      studentsMissingOrInvalidNormalized10DigitPhoneCount: phoneAudit.invalidOrMissing,
      duplicateNormalizedPhoneGroupCount: phoneAudit.duplicateGroupCount,
      duplicateNormalizedPhoneAffectedRecordCount: phoneAudit.duplicateAffectedRecordCount,
      courseCount,
      activeCourseCount,
      paymentCount
    },
    portalData: {
      studentAccountCount,
      activeStudentAccountCount,
      disabledStudentAccountCount,
      enrollmentCount,
      activeEnrollmentCount,
      revokedEnrollmentCount: enrollmentStatusCounts.Revoked,
      suspendedEnrollmentCount: enrollmentStatusCounts.Suspended,
      expiredEnrollmentCount: enrollmentStatusCounts.Expired,
      courseModuleCount,
      activeCourseModuleCount,
      chapterCount,
      activeChapterCount,
      noteCount,
      publishedNoteCount,
      questionCount,
      activeQuestionCount,
      examAttemptCountByStatus: examAttemptStatusCounts,
      resultCount,
      resultsWithoutMatchingExamAttemptCount: resultWithoutAttemptCount,
      studentAccountsWithoutMatchingStudentCount: accountWithoutStudentCount,
      enrollmentsWithoutMatchingStudentCount: enrollmentWithoutStudentCount,
      enrollmentsWithoutMatchingCourseCount: enrollmentWithoutCourseCount,
      duplicateStudentAccountPerStudentGroupCount: duplicateAccountStudentGroups,
      duplicateEnrollmentStudentCourseGroupCount: duplicateEnrollmentGroups
    },
    readinessFlags: {
      HAS_STUDENTS: studentCount > 0,
      HAS_COURSES: courseCount > 0,
      HAS_PORTAL_ACCOUNTS: studentAccountCount > 0,
      HAS_ACTIVE_ENROLLMENTS: activeEnrollmentCount > 0,
      HAS_LEARNING_CONTENT: activeCourseModuleCount > 0 && activeChapterCount > 0 && publishedNoteCount > 0,
      HAS_ACTIVE_QUESTIONS: activeQuestionCount > 0,
      READY_FOR_STUDENT_LOGIN_TEST: readyLogin,
      READY_FOR_NOTE_TEST: readyNotes,
      READY_FOR_EXAM_TEST: readyExam
    }
  };

  console.log(JSON.stringify(output, null, 2));
  auditCompleted = true;
}

try {
  await runAudit();
} catch (error) {
  const message = error.message === 'MONGO_URI is required' ? error.message : 'Read-only audit could not complete';
  const detail = [error.name, error.code].filter(Boolean).join('/');
  console.error(`AUDIT_FAILED: ${message}${detail ? ` (${detail})` : ''}`);
  process.exitCode = 1;
} finally {
  await new Promise((resolve) => {
    setTimeout(resolve, 100);
  });
  await mongoose.disconnect().catch(() => {});
}
