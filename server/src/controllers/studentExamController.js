import mongoose from 'mongoose';
import { Chapter } from '../models/Chapter.js';
import { Course } from '../models/Course.js';
import { CourseModule } from '../models/CourseModule.js';
import { Enrollment } from '../models/Enrollment.js';
import { ExamAttempt } from '../models/ExamAttempt.js';
import { Question } from '../models/Question.js';
import { Result } from '../models/Result.js';
import { isAccessWindowValid } from '../middleware/studentAccess.js';
import { resolveCanonicalExamMapping, resolveLegacyExamMapping } from '../services/examChapterMappingService.js';
import {
  serializeMinimalChapter,
  serializeMinimalCourse,
  serializeMinimalModule,
  serializeStudentExamAttemptStatus,
  serializeStudentQuestion,
  serializeStudentResult
} from '../utils/studentPortalSerializers.js';

const DEFAULT_QUESTION_COUNT = 20;
const MAX_QUESTION_COUNT = 50;
const MAX_EXAM_MINUTES = 60;
const PASS_PERCENTAGE = 40;

function isObjectId(value) {
  return mongoose.Types.ObjectId.isValid(value);
}

function validateIds(res, ids) {
  for (const [label, value] of Object.entries(ids)) {
    if (!isObjectId(value)) {
      res.status(400).json({ message: `Invalid ${label}` });
      return false;
    }
  }
  return true;
}

function clampQuestionCount(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return DEFAULT_QUESTION_COUNT;
  return Math.max(1, Math.min(MAX_QUESTION_COUNT, Math.trunc(number)));
}

function shuffle(values) {
  const items = [...values];
  for (let index = items.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [items[index], items[swapIndex]] = [items[swapIndex], items[index]];
  }
  return items;
}

async function loadExamContext({ studentId, courseId, moduleId, chapterId, requireExam = true }) {
  const [course, module, chapter, enrollment] = await Promise.all([
    Course.findById(courseId).select('title name duration category status active'),
    CourseModule.findById(moduleId).select('title course active'),
    Chapter.findById(chapterId).select('title course module active'),
    Enrollment.findOne({ student: studentId, course: courseId })
  ]);

  if (!course || course.active === false || course.status !== 'Active') return { status: 404, message: 'Course not found' };
  if (!module || module.active === false || String(module.course) !== String(course._id)) {
    return { status: 404, message: 'Module not found' };
  }
  if (!chapter || chapter.active === false || String(chapter.course) !== String(course._id) || String(chapter.module) !== String(module._id)) {
    return { status: 404, message: 'Chapter not found' };
  }
  if (!enrollment || enrollment.status !== 'Active') return { status: 403, message: 'Course access not allowed' };
  if (!isAccessWindowValid(enrollment)) return { status: 403, message: 'Course access window is not active' };
  if (requireExam && !enrollment.examEnabled) return { status: 403, message: 'Exam access not enabled' };

  return { course, module, chapter, enrollment };
}

function getExpiry(questionCount, startedAt) {
  const minutes = Math.min(questionCount + 5, MAX_EXAM_MINUTES);
  return new Date(startedAt.getTime() + minutes * 60 * 1000);
}

function serializeAttemptQuestion(item) {
  return {
    questionId: item.questionId?.toString?.() || String(item.questionId || ''),
    questionText: item.questionText || '',
    options: Array.isArray(item.options) ? item.options : [],
    marks: item.marks || 1
  };
}

function serializeExamPayload(attempt, questions, context = {}) {
  return {
    attemptId: attempt._id,
    ...(context.course ? { course: serializeMinimalCourse(context.course) } : {}),
    ...(context.module ? { module: serializeMinimalModule(context.module) } : {}),
    ...(context.chapter ? { chapter: serializeMinimalChapter(context.chapter) } : {}),
    ...(context.subject ? { subject: { id: context.subject._id?.toString?.() || String(context.subject.id || ''), title: context.subject.title || '' } } : {}),
    ...(context.learningChapter ? { learningChapter: serializeMinimalChapter(context.learningChapter) } : {}),
    startedAt: attempt.startedAt,
    expiresAt: attempt.expiresAt,
    // The portal uses serverTime to correct a wrong clock on the student's device.
    serverTime: new Date().toISOString(),
    passMarkPercent: PASS_PERCENTAGE,
    totalQuestions: questions.length,
    totalMarks: attempt.totalMarks || questions.reduce((sum, question) => sum + (question.marks || 1), 0),
    questions
  };
}

export async function startExam(req, res) {
  const { courseId, subjectId, chapterId } = req.body || {};
  if (!validateIds(res, { courseId, subjectId, chapterId })) return;

  const resolvedMapping = await resolveCanonicalExamMapping({
    courseId,
    subjectId,
    learningChapterId: chapterId,
    requireQuestions: true,
    requireActiveCanonicalHierarchy: true
  });
  if (!resolvedMapping) return res.status(404).json({ message: 'No valid exam mapping exists for this chapter' });

  const context = await loadExamContext({
    studentId: req.student._id,
    courseId,
    moduleId: resolvedMapping.module._id,
    chapterId: resolvedMapping.legacyChapter._id
  });

  if (context.status) return res.status(context.status).json({ message: context.message });
  context.subject = { _id: subjectId };
  context.learningChapter = { _id: chapterId };

  const now = new Date();
  await ExamAttempt.updateMany(
    {
      student: req.student._id,
      course: context.course._id,
      module: context.module._id,
      chapter: context.chapter._id,
      canonicalSubject: subjectId,
      canonicalChapter: chapterId,
      status: 'InProgress',
      expiresAt: { $lt: now }
    },
    { $set: { status: 'Expired' } }
  );

  const existingAttempt = await ExamAttempt.findOne({
    student: req.student._id,
    course: context.course._id,
    module: context.module._id,
    chapter: context.chapter._id,
    canonicalSubject: subjectId,
    canonicalChapter: chapterId,
    status: 'InProgress',
    expiresAt: { $gte: now }
  }).select('startedAt expiresAt status');

  if (existingAttempt) {
    return res.status(409).json({
      message: 'An exam attempt is already in progress for this chapter',
      attemptId: existingAttempt._id
    });
  }

  const requestedCount = clampQuestionCount(req.body?.questionCount);
  const questions = await Question.find({
    course: context.course._id,
    module: context.module._id,
    chapter: context.chapter._id,
    active: true
  }).select('+correctOption');

  if (!questions.length) return res.status(409).json({ message: 'No active questions are available for this chapter' });

  const selectedQuestions = shuffle(questions).slice(0, requestedCount);
  const startedAt = new Date();
  const totalMarks = selectedQuestions.reduce((sum, question) => sum + (question.marks || 1), 0);
  let attempt;
  try {
    attempt = await ExamAttempt.create({
      student: req.student._id,
      enrollment: context.enrollment._id,
      course: context.course._id,
      module: context.module._id,
      chapter: context.chapter._id,
      canonicalSubject: subjectId,
      canonicalChapter: chapterId,
      questionIds: selectedQuestions.map((question) => question._id),
      answerSnapshot: selectedQuestions.map((question) => ({
        questionId: question._id,
        correctOption: question.correctOption,
        marks: question.marks || 1
      })),
      presentationSnapshot: selectedQuestions.map((question) => ({
        questionId: question._id,
        questionText: question.questionText,
        options: question.options,
        marks: question.marks || 1
      })),
      status: 'InProgress',
      startedAt,
      expiresAt: getExpiry(selectedQuestions.length, startedAt),
      totalMarks
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({ message: 'An exam attempt is already in progress for this chapter' });
    }
    return res.status(500).json({ message: 'Unable to start exam' });
  }

  res.status(201).json(serializeExamPayload(attempt, selectedQuestions.map(serializeStudentQuestion), context));
}

export async function getAttemptQuestions(req, res) {
  if (!isObjectId(req.params.attemptId)) return res.status(400).json({ message: 'Invalid attempt id' });

  const attempt = await ExamAttempt.findOne({
    _id: req.params.attemptId,
    student: req.student._id
  }).select('+presentationSnapshot');

  if (!attempt) return res.status(404).json({ message: 'Exam attempt not found' });
  if (attempt.status !== 'InProgress') return res.status(409).json({ message: 'Exam attempt is already finalized' });

  const now = new Date();
  if (attempt.expiresAt < now) {
    await ExamAttempt.updateOne({ _id: attempt._id, student: req.student._id, status: 'InProgress' }, { $set: { status: 'Expired' } });
    return res.status(403).json({ message: 'Exam attempt has expired' });
  }

  const questions = Array.isArray(attempt.presentationSnapshot) ? attempt.presentationSnapshot.map(serializeAttemptQuestion) : [];
  if (!questions.length) return res.status(404).json({ message: 'Exam questions are not available for this attempt' });

  let canonical = null;
  if (attempt.canonicalSubject && attempt.canonicalChapter) {
    canonical = {
      subject: { _id: attempt.canonicalSubject },
      learningChapter: { _id: attempt.canonicalChapter }
    };
  } else {
    const mapped = await resolveLegacyExamMapping({
      courseId: attempt.course,
      moduleId: attempt.module,
      legacyChapterId: attempt.chapter
    });
    if (mapped) canonical = { subject: mapped.mapping.subject, learningChapter: mapped.mapping.learningChapter };
  }
  res.json(serializeExamPayload(attempt, questions, canonical || {}));
}

export async function submitExam(req, res) {
  if (!isObjectId(req.params.attemptId)) return res.status(400).json({ message: 'Invalid attempt id' });
  if (!Array.isArray(req.body?.answers)) return res.status(400).json({ message: 'Answers must be an array' });
  if (req.body.answers.length > MAX_QUESTION_COUNT) return res.status(400).json({ message: 'Too many answers submitted' });

  const attempt = await ExamAttempt.findOne({
    _id: req.params.attemptId,
    student: req.student._id
  }).select('+answerSnapshot');

  if (!attempt) return res.status(404).json({ message: 'Exam attempt not found' });
  if (attempt.status !== 'InProgress') return res.status(409).json({ message: 'Exam attempt is already finalized' });

  const now = new Date();
  if (attempt.expiresAt < now) {
    await ExamAttempt.updateOne({ _id: attempt._id, status: 'InProgress' }, { $set: { status: 'Expired' } });
    return res.status(403).json({ message: 'Exam attempt has expired' });
  }

  const questionIdSet = new Set(attempt.questionIds.map((id) => id.toString()));
  const submittedIds = new Set();
  const answerMap = new Map();

  for (const answer of req.body.answers) {
    const questionId = String(answer?.questionId || '');
    if (!isObjectId(questionId)) return res.status(400).json({ message: 'Invalid answer questionId' });
    if (!questionIdSet.has(questionId)) return res.status(400).json({ message: 'Submitted question is not part of this attempt' });
    if (submittedIds.has(questionId)) return res.status(400).json({ message: 'Duplicate question answers are not allowed' });
    submittedIds.add(questionId);

    const selectedOption = Number(answer?.selectedOption);
    if (!Number.isInteger(selectedOption) || selectedOption < 0 || selectedOption > 5) {
      return res.status(400).json({ message: 'Invalid selectedOption' });
    }
    answerMap.set(questionId, selectedOption);
  }

  const snapshot = Array.isArray(attempt.answerSnapshot) ? attempt.answerSnapshot : [];
  const totalMarks = snapshot.reduce((sum, item) => sum + (item.marks || 1), 0);
  const score = snapshot.reduce((sum, item) => {
    const questionId = item.questionId.toString();
    return answerMap.get(questionId) === item.correctOption ? sum + (item.marks || 1) : sum;
  }, 0);
  const percentage = totalMarks > 0 ? Math.round((score / totalMarks) * 10000) / 100 : 0;
  const status = percentage >= PASS_PERCENTAGE ? 'Passed' : 'Failed';

  const finalized = await ExamAttempt.findOneAndUpdate(
    { _id: attempt._id, student: req.student._id, status: 'InProgress', expiresAt: { $gte: now } },
    { $set: { status: 'Submitted', submittedAt: now, score, totalMarks } },
    { returnDocument: 'after' }
  );

  if (!finalized) return res.status(409).json({ message: 'Exam attempt could not be finalized' });

  try {
    const result = await Result.create({
      student: finalized.student,
      enrollment: finalized.enrollment,
      course: finalized.course,
      examAttempt: finalized._id,
      score,
      totalMarks,
      percentage,
      status,
      submittedAt: now
    });

    const populated = await Result.findById(result._id)
      .populate('course', 'title name duration category status active')
      .populate({
        path: 'examAttempt',
        select: 'module chapter status startedAt expiresAt submittedAt questionIds',
        populate: [
          { path: 'module', select: 'title' },
          { path: 'chapter', select: 'title' }
        ]
      });

    return res.json({ result: serializeStudentResult(populated) });
  } catch (error) {
    if (error?.code === 11000) return res.status(409).json({ message: 'Result already exists for this attempt' });
    // Roll the attempt back so the student is not left with a finalized attempt and no result.
    await ExamAttempt.updateOne(
      { _id: finalized._id, status: 'Submitted' },
      { $set: { status: 'InProgress' }, $unset: { submittedAt: '' } }
    ).catch(() => {});
    return res.status(500).json({ message: 'Unable to save result. Please submit again.' });
  }
}

export async function getAttemptStatus(req, res) {
  if (!isObjectId(req.params.attemptId)) return res.status(400).json({ message: 'Invalid attempt id' });

  const attempt = await ExamAttempt.findOne({
    _id: req.params.attemptId,
    student: req.student._id
  }).select('status startedAt expiresAt submittedAt score totalMarks');

  if (!attempt) return res.status(404).json({ message: 'Exam attempt not found' });
  res.json({ attempt: serializeStudentExamAttemptStatus(attempt) });
}

export async function listMyResults(req, res) {
  const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 100);
  const results = await Result.find({ student: req.student._id })
    .populate('course', 'title name duration category status active')
    .populate({
      path: 'examAttempt',
      select: 'module chapter status startedAt expiresAt submittedAt questionIds',
      populate: [
        { path: 'module', select: 'title' },
        { path: 'chapter', select: 'title' }
      ]
    })
    .sort({ submittedAt: -1 })
    .limit(limit);

  res.json({ results: results.map(serializeStudentResult) });
}

export async function getMyResult(req, res) {
  if (!isObjectId(req.params.resultId)) return res.status(400).json({ message: 'Invalid result id' });

  const result = await Result.findOne({ _id: req.params.resultId, student: req.student._id })
    .populate('course', 'title name duration category status active')
    .populate({
      path: 'examAttempt',
      select: 'module chapter status startedAt expiresAt submittedAt questionIds',
      populate: [
        { path: 'module', select: 'title' },
        { path: 'chapter', select: 'title' }
      ]
    });

  if (!result) return res.status(404).json({ message: 'Result not found' });
  res.json({ result: serializeStudentResult(result) });
}
