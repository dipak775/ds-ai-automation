import mongoose from 'mongoose';
import { CourseCurriculum } from '../models/CourseCurriculum.js';
import { Enrollment } from '../models/Enrollment.js';
import { LearningChapter } from '../models/LearningChapter.js';
import { SharedNote } from '../models/SharedNote.js';
import { SHARED_QUESTION_TYPES, SharedQuestion } from '../models/SharedQuestion.js';
import { isAccessWindowValid } from '../middleware/studentAccess.js';

const DEFAULT_PAGE_LIMIT = 20;
const MAX_PAGE_LIMIT = 100;
const SEARCH_LIMIT = 100;
const TAG_LIMIT = 80;
const DIFFICULTIES = ['Easy', 'Medium', 'Hard'];
const noteSortFields = new Set(['order', 'title', 'createdAt', 'updatedAt']);
const questionSortFields = new Set(['order', 'questionType', 'difficulty', 'marks', 'createdAt', 'updatedAt']);

function isObjectId(value) {
  return mongoose.Types.ObjectId.isValid(value);
}

function idOf(value) {
  return value?._id?.toString?.() || value?.toString?.() || '';
}

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function cleanString(value, maxLength, fieldName) {
  if (value === undefined || value === '') return { value: '' };
  if (value === null || typeof value === 'object') return { error: `${fieldName} must be a string` };
  const cleaned = String(value).trim();
  if (cleaned.length > maxLength) return { error: `${fieldName} must be ${maxLength} characters or less` };
  return { value: cleaned };
}

function cleanPositiveInteger(value, fieldName) {
  const number = Number(value);
  if (!Number.isInteger(number) || number < 1) return { error: `${fieldName} must be a positive integer` };
  return { value: number };
}

function rejectUnsafeQuery(query, allowedFields) {
  for (const key of Object.keys(query || {})) {
    if (key.startsWith('$') || key.includes('.')) return 'Query contains an invalid field';
    if (!allowedFields.has(key)) return `Unknown query field: ${key}`;
  }
  return '';
}

function rejectUnexpectedQuery(req, res) {
  const queryError = rejectUnsafeQuery(req.query, new Set());
  if (!queryError) return false;
  res.status(400).json({ message: queryError });
  return true;
}

function parsePagination(query) {
  const page = cleanPositiveInteger(query.page ?? 1, 'page');
  if (page.error) return { error: page.error };

  const limit = cleanPositiveInteger(query.limit ?? DEFAULT_PAGE_LIMIT, 'limit');
  if (limit.error) return { error: limit.error };

  const boundedLimit = Math.min(limit.value, MAX_PAGE_LIMIT);
  return { page: page.value, limit: boundedLimit, skip: (page.value - 1) * boundedLimit };
}

function buildSort(query, allowedFields, fallback) {
  const sortBy = query.sortBy || '';
  const sortOrder = query.sortOrder || 'asc';
  if (sortBy && !allowedFields.has(sortBy)) return { error: 'Invalid sortBy' };
  if (!['asc', 'desc'].includes(sortOrder)) return { error: 'Invalid sortOrder' };
  if (!sortBy) return { sort: fallback };
  return { sort: { [sortBy]: sortOrder === 'desc' ? -1 : 1, _id: 1 } };
}

function sendPaged(res, key, items, { page, limit, total }) {
  const totalPages = Math.max(Math.ceil(total / limit), 1);
  res.json({
    [key]: items,
    items,
    page,
    limit,
    total,
    totalPages,
    hasNextPage: page < totalPages,
    hasPreviousPage: page > 1
  });
}

function isCourseActive(course) {
  return course && course.active !== false && course.status === 'Active';
}

function serializeCourse(course, { curriculumCount = 0 } = {}) {
  return {
    id: idOf(course._id),
    title: course.title || course.name || '',
    name: course.name || '',
    duration: course.duration || '',
    category: course.category || '',
    slug: course.slug || '',
    shortDescription: course.shortDescription || '',
    thumbnailUrl: course.thumbnailUrl || course.thumbnail || '',
    curriculum: {
      available: curriculumCount > 0,
      chapterCount: curriculumCount
    }
  };
}

function serializeSubject(subject) {
  return {
    id: idOf(subject._id),
    title: subject.title || '',
    slug: subject.slug || '',
    description: subject.description || '',
    category: subject.category || '',
    order: subject.order || 0
  };
}

function serializeChapter(chapter, curriculum = null, counts = {}) {
  return {
    id: idOf(chapter._id),
    title: chapter.title || '',
    slug: chapter.slug || '',
    description: chapter.description || '',
    order: curriculum?.chapterOrder ?? chapter.order ?? 0,
    subjectOrder: curriculum?.subjectOrder ?? undefined,
    noteCount: counts.noteCount,
    questionCount: counts.questionCount
  };
}

function serializeNote(note, { includeContent = false } = {}) {
  return {
    id: idOf(note._id),
    title: note.title || '',
    ...(includeContent ? { content: note.content || '' } : {}),
    order: note.order || 0,
    updatedAt: note.updatedAt
  };
}

function serializeQuestion(question) {
  const output = {
    id: idOf(question._id),
    questionType: question.questionType,
    questionText: question.questionText || '',
    difficulty: question.difficulty || 'Medium',
    marks: question.marks ?? 1,
    order: question.order || 0,
    tags: Array.isArray(question.tags) ? question.tags : [],
    updatedAt: question.updatedAt
  };

  if (question.questionType === 'MCQ') output.options = Array.isArray(question.options) ? question.options : [];
  if (question.questionType === 'Coding') {
    output.programmingLanguage = question.programmingLanguage || '';
    output.problemStatement = question.problemStatement || '';
    output.starterCode = question.starterCode || '';
    output.sampleInput = question.sampleInput || '';
    output.sampleOutput = question.sampleOutput || '';
  }

  return output;
}

async function getActiveEnrollments(studentId) {
  const enrollments = await Enrollment.find({ student: studentId, status: 'Active' })
    .populate('course', 'title name duration category slug shortDescription thumbnail thumbnailUrl status active')
    .sort({ grantedAt: -1 });

  return enrollments.filter((enrollment) => isAccessWindowValid(enrollment) && isCourseActive(enrollment.course));
}

async function getAccessibleCourse(studentId, courseId) {
  if (!isObjectId(courseId)) return { status: 400, message: 'Invalid course id' };
  const enrollment = await Enrollment.findOne({ student: studentId, course: courseId })
    .populate('course', 'title name duration category slug shortDescription thumbnail thumbnailUrl status active');

  if (!enrollment || enrollment.status !== 'Active') return { status: 403, message: 'Course access not allowed' };
  if (!isAccessWindowValid(enrollment)) return { status: 403, message: 'Course access window is not active' };
  if (!isCourseActive(enrollment.course)) return { status: 404, message: 'Course not found' };

  return { enrollment, course: enrollment.course };
}

function activeCurriculumQuery(extra = {}) {
  return { active: true, ...extra };
}

async function getActiveCurriculaForCourse(courseId, extra = {}) {
  const curricula = await CourseCurriculum.find(activeCurriculumQuery({ course: courseId, ...extra }))
    .populate('subject', 'title slug description category active order')
    .populate('chapter', 'title slug description active order subject')
    .sort({ subjectOrder: 1, chapterOrder: 1, createdAt: 1, _id: 1 });

  return curricula.filter((item) => {
    const subject = item.subject;
    const chapter = item.chapter;
    return subject && chapter && subject.active !== false && chapter.active !== false && String(chapter.subject) === String(subject._id);
  });
}

async function getAuthorizedChapterForStudent(studentId, chapterId, { subjectId } = {}) {
  if (!isObjectId(chapterId)) return { status: 400, message: 'Invalid chapter id' };
  if (subjectId && !isObjectId(subjectId)) return { status: 400, message: 'Invalid subject id' };

  const chapter = await LearningChapter.findOne({ _id: chapterId, active: true }).populate('subject', 'title slug description category active order');
  if (!chapter || !chapter.subject || chapter.subject.active === false) return { status: 404, message: 'Chapter not found' };
  if (subjectId && String(chapter.subject._id) !== String(subjectId)) return { status: 404, message: 'Chapter not found' };

  const enrollments = await getActiveEnrollments(studentId);
  if (!enrollments.length) return { status: 403, message: 'Course access not allowed' };

  const courseIds = enrollments.map((enrollment) => enrollment.course._id);
  const curriculum = await CourseCurriculum.findOne({
    course: { $in: courseIds },
    subject: chapter.subject._id,
    chapter: chapter._id,
    active: true
  }).sort({ subjectOrder: 1, chapterOrder: 1, createdAt: 1, _id: 1 });

  if (!curriculum) return { status: 404, message: 'Chapter not found' };
  return { chapter, subject: chapter.subject, curriculum };
}

async function countVisibleContent(subjectId, chapterId) {
  const [noteCount, questionCount] = await Promise.all([
    SharedNote.countDocuments({ subject: subjectId, chapter: chapterId, active: true, published: true }),
    SharedQuestion.countDocuments({ subject: subjectId, chapter: chapterId, active: true, studentVisible: true })
  ]);
  return { noteCount, questionCount };
}

function groupCurriculaBySubject(curricula) {
  const grouped = new Map();
  for (const item of curricula) {
    const subjectId = idOf(item.subject._id);
    if (!grouped.has(subjectId)) {
      grouped.set(subjectId, {
        subject: serializeSubject(item.subject),
        subjectOrder: item.subjectOrder || 0,
        chapters: []
      });
    }
    grouped.get(subjectId).chapters.push(serializeChapter(item.chapter, item));
  }
  return Array.from(grouped.values()).sort((a, b) => a.subjectOrder - b.subjectOrder || a.subject.title.localeCompare(b.subject.title));
}

export async function listSharedCurriculumCourses(req, res) {
  if (rejectUnexpectedQuery(req, res)) return;

  const enrollments = await getActiveEnrollments(req.student._id);
  const courseIds = enrollments.map((enrollment) => enrollment.course._id);
  if (!courseIds.length) return res.status(403).json({ message: 'Course access not allowed' });

  const curricula = await CourseCurriculum.find({ course: { $in: courseIds }, active: true })
    .populate('subject', 'active')
    .populate('chapter', 'active subject');

  const countsByCourse = new Map();
  for (const item of curricula) {
    if (!item.subject || !item.chapter || item.subject.active === false || item.chapter.active === false) continue;
    if (String(item.chapter.subject) !== String(item.subject._id)) continue;
    const courseId = idOf(item.course);
    countsByCourse.set(courseId, (countsByCourse.get(courseId) || 0) + 1);
  }

  const seen = new Set();
  const courses = [];
  for (const enrollment of enrollments) {
    const courseId = idOf(enrollment.course._id);
    if (seen.has(courseId) || !countsByCourse.has(courseId)) continue;
    seen.add(courseId);
    courses.push(serializeCourse(enrollment.course, { curriculumCount: countsByCourse.get(courseId) }));
  }

  res.json({ courses });
}

export async function getSharedCurriculumCourse(req, res) {
  if (rejectUnexpectedQuery(req, res)) return;

  const access = await getAccessibleCourse(req.student._id, req.params.courseId);
  if (access.status) return res.status(access.status).json({ message: access.message });

  const curricula = await getActiveCurriculaForCourse(access.course._id);
  const subjects = groupCurriculaBySubject(curricula);

  for (const subjectGroup of subjects) {
    for (const chapter of subjectGroup.chapters) {
      const counts = await countVisibleContent(subjectGroup.subject.id, chapter.id);
      chapter.noteCount = counts.noteCount;
      chapter.questionCount = counts.questionCount;
    }
  }

  res.json({
    course: serializeCourse(access.course, { curriculumCount: curricula.length }),
    subjects
  });
}

export async function listSharedCurriculumSubjects(req, res) {
  if (rejectUnexpectedQuery(req, res)) return;

  const access = await getAccessibleCourse(req.student._id, req.params.courseId);
  if (access.status) return res.status(access.status).json({ message: access.message });

  const curricula = await getActiveCurriculaForCourse(access.course._id);
  const subjects = groupCurriculaBySubject(curricula).map((item) => item.subject);
  res.json({ subjects });
}

export async function listSharedCurriculumChapters(req, res) {
  if (rejectUnexpectedQuery(req, res)) return;

  const access = await getAccessibleCourse(req.student._id, req.params.courseId);
  if (access.status) return res.status(access.status).json({ message: access.message });
  if (!isObjectId(req.params.subjectId)) return res.status(400).json({ message: 'Invalid subject id' });

  const curricula = await getActiveCurriculaForCourse(access.course._id, { subject: req.params.subjectId });
  const chapters = curricula.map((item) => serializeChapter(item.chapter, item));
  res.json({ chapters });
}

export async function getSharedCurriculumChapter(req, res) {
  if (rejectUnexpectedQuery(req, res)) return;

  const access = await getAuthorizedChapterForStudent(req.student._id, req.params.chapterId);
  if (access.status) return res.status(access.status).json({ message: access.message });

  const counts = await countVisibleContent(access.subject._id, access.chapter._id);
  res.json({
    chapter: {
      ...serializeChapter(access.chapter, access.curriculum, counts),
      subject: serializeSubject(access.subject)
    }
  });
}

export async function listSharedCurriculumNotes(req, res) {
  const queryError = rejectUnsafeQuery(req.query, new Set(['page', 'limit', 'search', 'sortBy', 'sortOrder']));
  if (queryError) return res.status(400).json({ message: queryError });

  const access = await getAuthorizedChapterForStudent(req.student._id, req.params.chapterId);
  if (access.status) return res.status(access.status).json({ message: access.message });

  const pageInfo = parsePagination(req.query);
  if (pageInfo.error) return res.status(400).json({ message: pageInfo.error });

  const sortInfo = buildSort(req.query, noteSortFields, { order: 1, title: 1, _id: 1 });
  if (sortInfo.error) return res.status(400).json({ message: sortInfo.error });

  const filter = { subject: access.subject._id, chapter: access.chapter._id, active: true, published: true };
  if (req.query.search !== undefined && req.query.search !== '') {
    const search = cleanString(req.query.search, SEARCH_LIMIT, 'search');
    if (search.error) return res.status(400).json({ message: search.error });
    if (search.value) filter.title = new RegExp(escapeRegex(search.value), 'i');
  }

  const [notes, total] = await Promise.all([
    SharedNote.find(filter).sort(sortInfo.sort).skip(pageInfo.skip).limit(pageInfo.limit),
    SharedNote.countDocuments(filter)
  ]);

  sendPaged(res, 'notes', notes.map((note) => serializeNote(note, { includeContent: false })), {
    page: pageInfo.page,
    limit: pageInfo.limit,
    total
  });
}

export async function getSharedCurriculumNote(req, res) {
  if (rejectUnexpectedQuery(req, res)) return;

  if (!isObjectId(req.params.noteId)) return res.status(400).json({ message: 'Invalid note id' });

  const note = await SharedNote.findOne({ _id: req.params.noteId, active: true, published: true });
  if (!note) return res.status(404).json({ message: 'Note not found' });

  const access = await getAuthorizedChapterForStudent(req.student._id, note.chapter);
  if (access.status || String(note.subject) !== String(access.subject?._id)) {
    return res.status(404).json({ message: 'Note not found' });
  }

  res.json({ note: serializeNote(note, { includeContent: true }) });
}

export async function listSharedCurriculumQuestions(req, res) {
  const queryError = rejectUnsafeQuery(req.query, new Set([
    'page',
    'limit',
    'search',
    'questionType',
    'difficulty',
    'tags',
    'sortBy',
    'sortOrder'
  ]));
  if (queryError) return res.status(400).json({ message: queryError });

  const access = await getAuthorizedChapterForStudent(req.student._id, req.params.chapterId);
  if (access.status) return res.status(access.status).json({ message: access.message });

  const pageInfo = parsePagination(req.query);
  if (pageInfo.error) return res.status(400).json({ message: pageInfo.error });

  const sortInfo = buildSort(req.query, questionSortFields, { order: 1, createdAt: 1, _id: 1 });
  if (sortInfo.error) return res.status(400).json({ message: sortInfo.error });

  const filter = { subject: access.subject._id, chapter: access.chapter._id, active: true, studentVisible: true };

  if (req.query.questionType !== undefined) {
    if (!SHARED_QUESTION_TYPES.includes(req.query.questionType)) return res.status(400).json({ message: 'Invalid questionType' });
    filter.questionType = req.query.questionType;
  }
  if (req.query.difficulty !== undefined) {
    if (!DIFFICULTIES.includes(req.query.difficulty)) return res.status(400).json({ message: 'Invalid difficulty' });
    filter.difficulty = req.query.difficulty;
  }
  if (req.query.tags !== undefined && req.query.tags !== '') {
    if (typeof req.query.tags === 'object') return res.status(400).json({ message: 'Invalid tags' });
    const tags = String(req.query.tags).split(',').map((tag) => tag.trim()).filter(Boolean);
    if (tags.length > 20 || tags.some((tag) => tag.length > TAG_LIMIT)) return res.status(400).json({ message: 'Invalid tags' });
    filter.tags = { $all: tags };
  }
  if (req.query.search !== undefined && req.query.search !== '') {
    const search = cleanString(req.query.search, SEARCH_LIMIT, 'search');
    if (search.error) return res.status(400).json({ message: search.error });
    if (search.value) filter.questionText = new RegExp(escapeRegex(search.value), 'i');
  }

  const [questions, total] = await Promise.all([
    SharedQuestion.find(filter).sort(sortInfo.sort).skip(pageInfo.skip).limit(pageInfo.limit),
    SharedQuestion.countDocuments(filter)
  ]);

  sendPaged(res, 'questions', questions.map(serializeQuestion), {
    page: pageInfo.page,
    limit: pageInfo.limit,
    total
  });
}

export async function getSharedCurriculumQuestion(req, res) {
  if (rejectUnexpectedQuery(req, res)) return;

  if (!isObjectId(req.params.questionId)) return res.status(400).json({ message: 'Invalid question id' });

  const question = await SharedQuestion.findOne({ _id: req.params.questionId, active: true, studentVisible: true });
  if (!question) return res.status(404).json({ message: 'Question not found' });

  const access = await getAuthorizedChapterForStudent(req.student._id, question.chapter);
  if (access.status || String(question.subject) !== String(access.subject?._id)) {
    return res.status(404).json({ message: 'Question not found' });
  }

  res.json({ question: serializeQuestion(question) });
}
