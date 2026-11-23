import mongoose from 'mongoose';
import { CourseCurriculum } from '../models/CourseCurriculum.js';
import { Enrollment } from '../models/Enrollment.js';
import { NoteAssignment } from '../models/NoteAssignment.js';
import { QuestionAssignment } from '../models/QuestionAssignment.js';
import { SharedNote } from '../models/SharedNote.js';
import { SharedQuestion } from '../models/SharedQuestion.js';
import { isAccessWindowValid } from '../middleware/studentAccess.js';
import { resolveCanonicalExamMapping } from '../services/examChapterMappingService.js';

const validId = (value) => mongoose.Types.ObjectId.isValid(value);
const id = (value) => value?._id?.toString?.() || value?.toString?.() || '';

async function authorizeLocation(req) {
  const { courseId, subjectId, chapterId } = req.params;
  if (![courseId, subjectId, chapterId].every(validId)) return { status: 400, message: 'Invalid Course–Subject–Chapter location' };
  const enrollment = await Enrollment.findOne({ student: req.student._id, course: courseId, status: 'Active' }).populate('course', 'title name status active');
  if (!enrollment) return { status: 403, message: 'Active enrollment is required' };
  if (!isAccessWindowValid(enrollment)) return { status: 403, message: 'Enrollment is expired or not yet active' };
  if (!enrollment.course || enrollment.course.active === false || enrollment.course.status !== 'Active') return { status: 403, message: 'Course is not active' };
  const curriculum = await CourseCurriculum.findOne({ course: courseId, subject: subjectId, chapter: chapterId, active: true })
    .populate('subject', 'title slug description active')
    .populate('chapter', 'title slug description active subject');
  if (!curriculum || !curriculum.subject || !curriculum.chapter ||
      curriculum.subject.active === false || curriculum.chapter.active === false ||
      id(curriculum.chapter.subject) !== id(curriculum.subject._id)) {
    return { status: 403, message: 'Curriculum location is not assigned to this course' };
  }
  return { enrollment, curriculum };
}

function safeQuestion(question) {
  const output = {
    id: id(question._id), questionType: question.questionType, questionText: question.questionText,
    title: question.title || '', difficulty: question.difficulty, marks: question.marks,
    options: question.questionType === 'MCQ' ? question.options || [] : undefined,
    programmingLanguage: question.questionType === 'Coding' ? question.programmingLanguage : undefined,
    problemStatement: question.questionType === 'Coding' ? question.problemStatement : undefined,
    inputDescription: question.questionType === 'Coding' ? question.inputDescription : undefined,
    outputDescription: question.questionType === 'Coding' ? question.outputDescription : undefined,
    examples: question.questionType === 'Coding' ? question.examples : undefined,
    constraints: question.questionType === 'Coding' ? question.constraints : undefined
  };
  return output;
}

export async function getCourseChapterContent(req, res) {
  const access = await authorizeLocation(req);
  if (access.status) return res.status(access.status).json({ message: access.message });
  const location = { course: req.params.courseId, subject: req.params.subjectId, chapter: req.params.chapterId, active: true };
  const [noteLinks, questionLinks, examContext] = await Promise.all([
    NoteAssignment.find(location).populate({ path: 'note', match: { active: true, published: true }, select: 'title summary content codeExamples updatedAt' }),
    QuestionAssignment.find(location).populate({ path: 'question', match: { active: true, studentVisible: true } }),
    access.enrollment.examEnabled
      ? resolveCanonicalExamMapping({
          courseId: req.params.courseId,
          subjectId: req.params.subjectId,
          learningChapterId: req.params.chapterId,
          requireQuestions: true,
          requireActiveCanonicalHierarchy: true
        })
      : null
  ]);
  const notes = noteLinks.filter((item) => item.note).map((item) => ({
    id: id(item.note._id), title: item.note.title, summary: item.note.summary || '', content: item.note.content,
    codeExamples: item.note.codeExamples || '', updatedAt: item.note.updatedAt
  }));
  const groupedQuestions = { MCQ: [], ShortAnswer: [], LongAnswer: [], Coding: [] };
  for (const link of questionLinks) if (link.question) groupedQuestions[link.question.questionType].push(safeQuestion(link.question));
  res.json({
    courseId: req.params.courseId,
    courseTitle: access.enrollment.course.title || access.enrollment.course.name || '',
    subject: { id: id(access.curriculum.subject._id), title: access.curriculum.subject.title },
    chapter: { id: id(access.curriculum.chapter._id), title: access.curriculum.chapter.title, description: access.curriculum.chapter.description || '' },
    notes,
    questions: groupedQuestions,
    exam: examContext ? { available: true, label: 'Start Exam' } : null
  });
}

export async function getAssignedNote(req, res) {
  if (!validId(req.params.noteId)) return res.status(400).json({ message: 'Invalid note id' });
  const access = await authorizeLocation(req);
  if (access.status) return res.status(access.status).json({ message: access.message });
  const assignment = await NoteAssignment.findOne({
    note: req.params.noteId, course: req.params.courseId, subject: req.params.subjectId, chapter: req.params.chapterId, active: true
  });
  if (!assignment) return res.status(403).json({ message: 'Note is not assigned to this curriculum location' });
  const note = await SharedNote.findOne({ _id: req.params.noteId, active: true, published: true }).select('title summary content codeExamples updatedAt');
  if (!note) return res.status(403).json({ message: 'Note is not available' });
  res.json({ note });
}

export async function getAssignedQuestion(req, res) {
  if (!validId(req.params.questionId)) return res.status(400).json({ message: 'Invalid question id' });
  const access = await authorizeLocation(req);
  if (access.status) return res.status(access.status).json({ message: access.message });
  const assignment = await QuestionAssignment.findOne({
    question: req.params.questionId, course: req.params.courseId, subject: req.params.subjectId, chapter: req.params.chapterId, active: true
  });
  if (!assignment) return res.status(403).json({ message: 'Question is not assigned to this curriculum location' });
  const question = await SharedQuestion.findOne({ _id: req.params.questionId, active: true, studentVisible: true });
  if (!question) return res.status(403).json({ message: 'Question is not available' });
  res.json({ question: safeQuestion(question) });
}
