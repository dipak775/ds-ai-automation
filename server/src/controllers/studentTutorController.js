import mongoose from 'mongoose';
import { TutorQuestion } from '../models/TutorQuestion.js';
import { answerFromNotes } from '../services/tutorService.js';
import { httpError } from '../utils/pick.js';
import { cleanText } from '../utils/validators.js';

function optionalId(value, label) {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value !== 'string' || !mongoose.Types.ObjectId.isValid(value)) throw httpError(400, `Invalid ${label}`);
  return value;
}

// Route: POST /api/v1/student/tutor/courses/:courseId/ask
// requireNotesAccess('courseId') has already proved the student has an active enrollment with
// notes enabled, and put the checked enrollment and course on req.enrollment / req.course.
export async function askTutor(req, res) {
  const question = cleanText(typeof req.body?.question === 'string' ? req.body.question : '', 400);
  if (question.length < 3) throw httpError(400, 'Please type your question (at least 3 characters)');

  const subjectId = optionalId(req.body?.subjectId, 'subject');
  const chapterId = optionalId(req.body?.chapterId, 'chapter');

  const result = await answerFromNotes({
    courseId: req.params.courseId,
    courseTitle: req.course?.title || req.course?.name || '',
    subjectId,
    chapterId,
    question
  });

  // Record the question for the institute's "topics missing from notes" report. A logging
  // problem must never stop the student from getting an answer.
  TutorQuestion.create({
    student: req.student._id,
    course: req.params.courseId,
    question,
    answered: result.answered,
    mode: result.mode
  }).catch(() => {});

  res.json({
    answer: result.answer,
    sources: result.sources,
    answered: result.answered,
    mode: result.mode
  });
}
