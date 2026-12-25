import mongoose from 'mongoose';
import { Course } from '../models/Course.js';
import { CourseCurriculum } from '../models/CourseCurriculum.js';
import { LearningChapter } from '../models/LearningChapter.js';
import { LearningSubject } from '../models/LearningSubject.js';
import { SharedNote } from '../models/SharedNote.js';
import { SHARED_QUESTION_TYPES, SharedQuestion } from '../models/SharedQuestion.js';
import { escapeRegex } from '../utils/safeRegex.js';

const TITLE_LIMIT = 180;
const DESCRIPTION_LIMIT = 2000;
const CATEGORY_LIMIT = 120;
const SLUG_LIMIT = 180;
const SEARCH_LIMIT = 100;
const NOTE_CONTENT_LIMIT = 100000;
const QUESTION_TEXT_LIMIT = 10000;
const QUESTION_OPTION_LIMIT = 1000;
const QUESTION_EXPLANATION_LIMIT = 5000;
const MODEL_ANSWER_LIMIT = 20000;
const DETAILED_ANSWER_LIMIT = 50000;
const PROGRAMMING_LANGUAGE_LIMIT = 80;
const PROBLEM_STATEMENT_LIMIT = 30000;
const CODE_LIMIT = 50000;
const CODING_EXPLANATION_LIMIT = 20000;
const SAMPLE_LIMIT = 10000;
const TAG_LIMIT = 80;
const MAX_TAGS = 20;
const MAX_OPTIONS = 6;
const DIFFICULTIES = ['Easy', 'Medium', 'Hard'];
const DEFAULT_PAGE_LIMIT = 20;
const MAX_PAGE_LIMIT = 100;
const safeSlugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const subjectFields = new Set(['title', 'slug', 'description', 'category', 'active', 'order']);
const chapterFields = new Set(['title', 'slug', 'description', 'active', 'order']);
const courseCurriculumCreateFields = new Set(['chapterId', 'active', 'subjectOrder', 'chapterOrder']);
const courseCurriculumUpdateFields = new Set(['active', 'subjectOrder', 'chapterOrder']);
const sharedNoteFields = new Set(['title', 'summary', 'content', 'codeExamples', 'published', 'active', 'order']);
const sharedQuestionCommonFields = new Set([
  'questionType',
  'questionText',
  'difficulty',
  'marks',
  'studentVisible',
  'examEligible',
  'active',
  'order',
  'tags'
]);
const questionTypeFields = {
  MCQ: new Set(['options', 'correctOption', 'explanation']),
  ShortAnswer: new Set(['modelAnswer']),
  LongAnswer: new Set(['detailedAnswer', 'keyPoints']),
  Coding: new Set([
    'programmingLanguage',
    'problemStatement',
    'starterCode',
    'solutionCode',
    'codingExplanation',
    'sampleInput',
    'sampleOutput'
  ])
};
const allQuestionFields = new Set([
  ...sharedQuestionCommonFields,
  ...questionTypeFields.MCQ,
  ...questionTypeFields.ShortAnswer,
  ...questionTypeFields.LongAnswer,
  ...questionTypeFields.Coding
]);
const subjectSortFields = new Set(['order', 'title', 'slug', 'category', 'active', 'createdAt', 'updatedAt']);
const chapterSortFields = new Set(['order', 'title', 'slug', 'active', 'createdAt', 'updatedAt']);
const courseCurriculumSortFields = new Set(['subjectOrder', 'chapterOrder', 'active', 'createdAt', 'updatedAt']);
const noteSortFields = new Set(['order', 'title', 'createdAt', 'updatedAt']);
const questionSortFields = new Set(['order', 'questionType', 'difficulty', 'marks', 'createdAt', 'updatedAt']);
const answerFieldNames = [
  'correctOption',
  'explanation',
  'modelAnswer',
  'detailedAnswer',
  'keyPoints',
  'solutionCode',
  'codingExplanation'
];
const questionPayloadFields = [
  'options',
  'correctOption',
  'explanation',
  'modelAnswer',
  'detailedAnswer',
  'keyPoints',
  'programmingLanguage',
  'problemStatement',
  'starterCode',
  'solutionCode',
  'codingExplanation',
  'sampleInput',
  'sampleOutput'
];

function isObjectId(value) {
  return mongoose.Types.ObjectId.isValid(value);
}

function idOf(value) {
  return value?._id?.toString?.() || value?.toString?.() || '';
}

function isDuplicateKey(error) {
  return error?.code === 11000;
}

function isValidationError(error) {
  return error?.name === 'ValidationError' || error?.name === 'CastError';
}

function sendDuplicate(res, message) {
  return res.status(409).json({ message });
}

function cleanString(value, maxLength, fieldName, { required = false, lowercase = false } = {}) {
  if (value === undefined) {
    if (required) return { error: `${fieldName} is required` };
    return { value: undefined };
  }
  if (value === null || typeof value === 'object') return { error: `${fieldName} must be a string` };
  let cleaned = String(value).trim();
  if (lowercase) cleaned = cleaned.toLowerCase();
  if (required && !cleaned) return { error: `${fieldName} is required` };
  if (cleaned.length > maxLength) return { error: `${fieldName} must be ${maxLength} characters or less` };
  return { value: cleaned };
}

function cleanBoolean(value, fieldName) {
  if (value === undefined) return { value: undefined };
  if (typeof value === 'boolean') return { value };
  if (typeof value === 'string') {
    if (value === 'true') return { value: true };
    if (value === 'false') return { value: false };
  }
  return { error: `${fieldName} must be true or false` };
}

function cleanNonNegativeInteger(value, fieldName) {
  if (value === undefined) return { value: undefined };
  const number = typeof value === 'number' ? value : Number(value);
  if (!Number.isInteger(number) || number < 0) return { error: `${fieldName} must be a non-negative integer` };
  return { value: number };
}

function cleanNumber(value, fieldName, { min = 0, max = 100 } = {}) {
  if (value === undefined) return { value: undefined };
  const number = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(number) || number < min || number > max) return { error: `${fieldName} must be between ${min} and ${max}` };
  return { value: number };
}

function rejectUnsafeKeys(source, allowedFields) {
  const body = source || {};
  if (!body || typeof body !== 'object' || Array.isArray(body)) return 'Request body must be an object';

  for (const key of Object.keys(body)) {
    if (key.startsWith('$') || key.includes('.')) return 'Request body contains an invalid field';
    if (!allowedFields.has(key)) return `Unknown or protected field: ${key}`;
  }
  return '';
}

function getAdminId(req) {
  return req.user?._id || undefined;
}

function buildSubjectPayload(body, { requireTitleAndSlug = false } = {}) {
  const unknownError = rejectUnsafeKeys(body, subjectFields);
  if (unknownError) return { error: unknownError };

  const payload = {};
  const title = cleanString(body.title, TITLE_LIMIT, 'title', { required: requireTitleAndSlug });
  if (title.error) return { error: title.error };
  if (title.value !== undefined) payload.title = title.value;

  const slug = cleanString(body.slug, SLUG_LIMIT, 'slug', { required: requireTitleAndSlug, lowercase: true });
  if (slug.error) return { error: slug.error };
  if (slug.value !== undefined) {
    if (!safeSlugPattern.test(slug.value)) return { error: 'slug must contain lowercase letters, numbers, and single hyphen separators only' };
    payload.slug = slug.value;
  }

  const description = cleanString(body.description, DESCRIPTION_LIMIT, 'description');
  if (description.error) return { error: description.error };
  if (description.value !== undefined) payload.description = description.value;

  const category = cleanString(body.category, CATEGORY_LIMIT, 'category');
  if (category.error) return { error: category.error };
  if (category.value !== undefined) payload.category = category.value;

  const active = cleanBoolean(body.active, 'active');
  if (active.error) return { error: active.error };
  if (active.value !== undefined) payload.active = active.value;

  const order = cleanNonNegativeInteger(body.order, 'order');
  if (order.error) return { error: order.error };
  if (order.value !== undefined) payload.order = order.value;

  return { payload };
}

function buildChapterPayload(body, { requireTitleAndSlug = false } = {}) {
  const unknownError = rejectUnsafeKeys(body, chapterFields);
  if (unknownError) return { error: unknownError };

  const payload = {};
  const title = cleanString(body.title, TITLE_LIMIT, 'title', { required: requireTitleAndSlug });
  if (title.error) return { error: title.error };
  if (title.value !== undefined) payload.title = title.value;

  const slug = cleanString(body.slug, SLUG_LIMIT, 'slug', { required: requireTitleAndSlug, lowercase: true });
  if (slug.error) return { error: slug.error };
  if (slug.value !== undefined) {
    if (!safeSlugPattern.test(slug.value)) return { error: 'slug must contain lowercase letters, numbers, and single hyphen separators only' };
    payload.slug = slug.value;
  }

  const description = cleanString(body.description, DESCRIPTION_LIMIT, 'description');
  if (description.error) return { error: description.error };
  if (description.value !== undefined) payload.description = description.value;

  const active = cleanBoolean(body.active, 'active');
  if (active.error) return { error: active.error };
  if (active.value !== undefined) payload.active = active.value;

  const order = cleanNonNegativeInteger(body.order, 'order');
  if (order.error) return { error: order.error };
  if (order.value !== undefined) payload.order = order.value;

  return { payload };
}

function buildCourseCurriculumCreatePayload(body) {
  const unknownError = rejectUnsafeKeys(body, courseCurriculumCreateFields);
  if (unknownError) return { error: unknownError };

  if (!body?.chapterId) return { error: 'chapterId is required' };
  if (!isObjectId(body.chapterId)) return { error: 'Invalid chapterId' };

  const payload = { chapterId: body.chapterId };
  const active = cleanBoolean(body.active, 'active');
  if (active.error) return { error: active.error };
  if (active.value !== undefined) payload.active = active.value;

  for (const field of ['subjectOrder', 'chapterOrder']) {
    const parsed = cleanNonNegativeInteger(body[field], field);
    if (parsed.error) return { error: parsed.error };
    if (parsed.value !== undefined) payload[field] = parsed.value;
  }

  return { payload };
}

function buildCourseCurriculumUpdatePayload(body) {
  const unknownError = rejectUnsafeKeys(body, courseCurriculumUpdateFields);
  if (unknownError) return { error: unknownError };

  const payload = {};
  const active = cleanBoolean(body.active, 'active');
  if (active.error) return { error: active.error };
  if (active.value !== undefined) payload.active = active.value;

  for (const field of ['subjectOrder', 'chapterOrder']) {
    const parsed = cleanNonNegativeInteger(body[field], field);
    if (parsed.error) return { error: parsed.error };
    if (parsed.value !== undefined) payload[field] = parsed.value;
  }

  return { payload };
}

function buildSharedNotePayload(body, { requireTitleAndContent = false } = {}) {
  const unknownError = rejectUnsafeKeys(body, sharedNoteFields);
  if (unknownError) return { error: unknownError };

  const payload = {};
  const title = cleanString(body.title, TITLE_LIMIT, 'title', { required: requireTitleAndContent });
  if (title.error) return { error: title.error };
  if (title.value !== undefined) payload.title = title.value;

  const content = cleanString(body.content, NOTE_CONTENT_LIMIT, 'content', { required: requireTitleAndContent });
  if (content.error) return { error: content.error };
  if (content.value !== undefined) payload.content = content.value;

  const summary = cleanString(body.summary, 2000, 'summary');
  if (summary.error) return { error: summary.error };
  if (summary.value !== undefined) payload.summary = summary.value;

  const codeExamples = cleanString(body.codeExamples, 50000, 'codeExamples');
  if (codeExamples.error) return { error: codeExamples.error };
  if (codeExamples.value !== undefined) payload.codeExamples = codeExamples.value;

  const published = cleanBoolean(body.published, 'published');
  if (published.error) return { error: published.error };
  if (published.value !== undefined) payload.published = published.value;

  const active = cleanBoolean(body.active, 'active');
  if (active.error) return { error: active.error };
  if (active.value !== undefined) payload.active = active.value;

  const order = cleanNonNegativeInteger(body.order, 'order');
  if (order.error) return { error: order.error };
  if (order.value !== undefined) payload.order = order.value;

  if (payload.active === false) payload.published = false;

  return { payload };
}

function cleanStringArray(value, fieldName, maxItems, maxLength) {
  if (value === undefined) return { value: undefined };
  if (!Array.isArray(value)) return { error: `${fieldName} must be an array` };
  if (value.length > maxItems) return { error: `${fieldName} can contain at most ${maxItems} values` };

  const values = [];
  for (const item of value) {
    if (item === null || typeof item === 'object') return { error: `${fieldName} values must be strings` };
    const cleaned = String(item).trim();
    if (!cleaned) return { error: `${fieldName} values must be non-empty` };
    if (cleaned.length > maxLength) return { error: `${fieldName} values must be ${maxLength} characters or less` };
    values.push(cleaned);
  }
  return { value: values };
}

function cleanOptions(value) {
  const options = cleanStringArray(value, 'options', MAX_OPTIONS, QUESTION_OPTION_LIMIT);
  if (options.error) return options;
  if (options.value === undefined) return options;
  if (options.value.length < 2) return { error: 'options must contain 2 to 6 values' };
  if (new Set(options.value.map((option) => option.toLowerCase())).size !== options.value.length) {
    return { error: 'options must be distinct' };
  }
  return options;
}

function rejectQuestionFieldsForType(body, questionType) {
  const unknownError = rejectUnsafeKeys(body, allQuestionFields);
  if (unknownError) return unknownError;

  const allowed = new Set([...sharedQuestionCommonFields, ...questionTypeFields[questionType]]);
  for (const key of Object.keys(body || {})) {
    if (!allowed.has(key)) return `${key} is not valid for ${questionType} questions`;
  }
  return '';
}

function buildSharedQuestionPayload(body, { mode, currentQuestion = null } = {}) {
  const requestedType = body?.questionType ?? currentQuestion?.questionType;
  if (!SHARED_QUESTION_TYPES.includes(requestedType)) return { error: 'Invalid questionType' };

  if (mode === 'update' && 'questionType' in body && body.questionType !== currentQuestion.questionType) {
    return { error: 'questionType changes are prohibited in Phase 2C' };
  }

  const fieldError = rejectQuestionFieldsForType(body || {}, requestedType);
  if (fieldError) return { error: fieldError };

  const payload = {};
  if ('questionType' in body) payload.questionType = requestedType;

  const questionText = cleanString(body.questionText, QUESTION_TEXT_LIMIT, 'questionText', { required: mode === 'create' });
  if (questionText.error) return { error: questionText.error };
  if (questionText.value !== undefined) payload.questionText = questionText.value;

  if ('difficulty' in body) {
    if (!DIFFICULTIES.includes(body.difficulty)) return { error: 'Invalid difficulty' };
    payload.difficulty = body.difficulty;
  }

  const marks = cleanNumber(body.marks, 'marks', { min: 0, max: 100 });
  if (marks.error) return { error: marks.error };
  if (marks.value !== undefined) payload.marks = marks.value;

  for (const field of ['studentVisible', 'examEligible', 'active']) {
    const parsed = cleanBoolean(body[field], field);
    if (parsed.error) return { error: parsed.error };
    if (parsed.value !== undefined) payload[field] = parsed.value;
  }

  const order = cleanNonNegativeInteger(body.order, 'order');
  if (order.error) return { error: order.error };
  if (order.value !== undefined) payload.order = order.value;

  const tags = cleanStringArray(body.tags, 'tags', MAX_TAGS, TAG_LIMIT);
  if (tags.error) return { error: tags.error };
  if (tags.value !== undefined) payload.tags = tags.value;

  if ('options' in body) {
    const options = cleanOptions(body.options);
    if (options.error) return { error: options.error };
    payload.options = options.value;
  }

  const correctOption = cleanNonNegativeInteger(body.correctOption, 'correctOption');
  if (correctOption.error) return { error: correctOption.error };
  if (correctOption.value !== undefined) payload.correctOption = correctOption.value;

  const hiddenStringFields = [
    ['explanation', QUESTION_EXPLANATION_LIMIT],
    ['modelAnswer', MODEL_ANSWER_LIMIT],
    ['detailedAnswer', DETAILED_ANSWER_LIMIT],
    ['programmingLanguage', PROGRAMMING_LANGUAGE_LIMIT],
    ['problemStatement', PROBLEM_STATEMENT_LIMIT],
    ['starterCode', CODE_LIMIT],
    ['solutionCode', CODE_LIMIT],
    ['codingExplanation', CODING_EXPLANATION_LIMIT],
    ['sampleInput', SAMPLE_LIMIT],
    ['sampleOutput', SAMPLE_LIMIT]
  ];

  for (const [field, limit] of hiddenStringFields) {
    const cleaned = cleanString(body[field], limit, field);
    if (cleaned.error) return { error: cleaned.error };
    if (cleaned.value !== undefined) payload[field] = cleaned.value;
  }

  const keyPoints = cleanStringArray(body.keyPoints, 'keyPoints', 30, QUESTION_OPTION_LIMIT);
  if (keyPoints.error) return { error: keyPoints.error };
  if (keyPoints.value !== undefined) payload.keyPoints = keyPoints.value;

  const finalState = {
    ...(currentQuestion
      ? Object.fromEntries([
          ...sharedQuestionCommonFields,
          ...questionPayloadFields
        ].map((field) => [field, currentQuestion[field]]))
      : {}),
    ...payload,
    questionType: requestedType
  };

  const finalError = validateQuestionFinalState(finalState, { mode });
  if (finalError) return { error: finalError };

  if (mode === 'create' && payload.active === false && (payload.studentVisible === true || payload.examEligible === true)) {
    return { error: 'Inactive questions cannot be student visible or exam eligible' };
  }

  if (payload.active === false) {
    payload.studentVisible = false;
    payload.examEligible = false;
  }

  return { payload };
}

function validateQuestionFinalState(question, { mode }) {
  if (!question.questionType || !SHARED_QUESTION_TYPES.includes(question.questionType)) return 'Invalid questionType';
  if (!question.questionText || !String(question.questionText).trim()) return 'questionText is required';
  if (question.examEligible === true && question.questionType !== 'MCQ') return 'Only MCQ questions can be exam eligible';

  if (question.questionType === 'MCQ') {
    const options = cleanOptions(question.options);
    if (options.error) return options.error;
    if (question.correctOption === undefined || question.correctOption === null) return 'correctOption is required';
    if (!Number.isInteger(question.correctOption) || question.correctOption < 0 || question.correctOption >= options.value.length) {
      return 'correctOption must reference an existing option';
    }
    return '';
  }

  if (question.examEligible === true) return 'Only MCQ questions can be exam eligible';
  if (mode === 'create' && question.examEligible === true) return 'Only MCQ questions can be exam eligible';

  if (question.questionType === 'ShortAnswer' && !String(question.modelAnswer || '').trim()) return 'modelAnswer is required';
  if (question.questionType === 'LongAnswer' && !String(question.detailedAnswer || '').trim()) return 'detailedAnswer is required';
  if (question.questionType === 'Coding') {
    if (!String(question.programmingLanguage || '').trim()) return 'programmingLanguage is required';
    if (!String(question.problemStatement || '').trim()) return 'problemStatement is required';
    if (!String(question.solutionCode || '').trim()) return 'solutionCode is required';
  }

  return '';
}

function parsePagination(query) {
  const page = cleanNonNegativeInteger(query.page ?? 1, 'page');
  if (page.error || page.value < 1) return { error: 'page must be a positive integer' };

  const limit = cleanNonNegativeInteger(query.limit ?? DEFAULT_PAGE_LIMIT, 'limit');
  if (limit.error || limit.value < 1) return { error: 'limit must be a positive integer' };

  return { page: page.value, limit: Math.min(limit.value, MAX_PAGE_LIMIT), skip: (page.value - 1) * Math.min(limit.value, MAX_PAGE_LIMIT) };
}

function parseActiveFilter(query, filter) {
  if (query.active === undefined) return '';
  const active = cleanBoolean(query.active, 'active');
  if (active.error) return active.error;
  filter.active = active.value;
  return '';
}

function parseBooleanFilter(query, field, filter) {
  if (query[field] === undefined) return '';
  const parsed = cleanBoolean(query[field], field);
  if (parsed.error) return parsed.error;
  filter[field] = parsed.value;
  return '';
}

function applySearchFilter(query, filter, fields) {
  if (query.search === undefined || query.search === '') return '';
  const search = cleanString(query.search, SEARCH_LIMIT, 'search');
  if (search.error) return search.error;
  if (!search.value) return '';
  const regex = new RegExp(escapeRegex(search.value), 'i');
  filter.$or = fields.map((field) => ({ [field]: regex }));
  return '';
}

function buildSort(query, allowedFields) {
  const sortBy = query.sortBy || '';
  const sortOrder = query.sortOrder || 'asc';
  if (sortBy && !allowedFields.has(sortBy)) return { error: 'Invalid sortBy' };
  if (!['asc', 'desc'].includes(sortOrder)) return { error: 'Invalid sortOrder' };
  if (!sortBy) return { sort: { order: 1, title: 1, _id: 1 } };
  return { sort: { [sortBy]: sortOrder === 'desc' ? -1 : 1, _id: 1 } };
}

function buildQuestionSort(query) {
  const sortInfo = buildSort(query, questionSortFields);
  if (sortInfo.error || query.sortBy) return sortInfo;
  return { sort: { order: 1, createdAt: 1, _id: 1 } };
}

function buildCourseCurriculumSort(query) {
  const sortInfo = buildSort(query, courseCurriculumSortFields);
  if (sortInfo.error || query.sortBy) return sortInfo;
  return { sort: { subjectOrder: 1, chapterOrder: 1, createdAt: 1, _id: 1 } };
}

function serializeSubject(subject) {
  if (!subject) return null;
  return {
    id: idOf(subject._id),
    title: subject.title || '',
    slug: subject.slug || '',
    description: subject.description || '',
    category: subject.category || '',
    active: subject.active !== false,
    order: subject.order || 0,
    createdAt: subject.createdAt,
    updatedAt: subject.updatedAt
  };
}

function serializeMinimalSubject(subject) {
  if (!subject || typeof subject !== 'object') return { id: idOf(subject) };
  return {
    id: idOf(subject._id),
    title: subject.title || '',
    slug: subject.slug || '',
    active: subject.active !== false
  };
}

function serializeChapter(chapter) {
  if (!chapter) return null;
  return {
    id: idOf(chapter._id),
    subject: serializeMinimalSubject(chapter.subject),
    title: chapter.title || '',
    slug: chapter.slug || '',
    description: chapter.description || '',
    active: chapter.active !== false,
    order: chapter.order || 0,
    createdAt: chapter.createdAt,
    updatedAt: chapter.updatedAt
  };
}

function serializeMinimalCourse(course) {
  if (!course || typeof course !== 'object') return { id: idOf(course) };
  return {
    id: idOf(course._id),
    title: course.title || course.name || '',
    name: course.name || '',
    active: course.active !== false,
    status: course.status || ''
  };
}

function isCourseActive(course) {
  return course?.active !== false && (!('status' in course) || !course.status || course.status === 'Active');
}

function serializeCourseCurriculum(curriculum) {
  if (!curriculum) return null;
  const subject = curriculum.subject && typeof curriculum.subject === 'object' ? curriculum.subject : null;
  const chapter = curriculum.chapter && typeof curriculum.chapter === 'object' ? curriculum.chapter : null;

  return {
    id: idOf(curriculum._id),
    course: serializeMinimalCourse(curriculum.course),
    subject: subject ? serializeMinimalSubject(subject) : idOf(curriculum.subject),
    chapter: chapter
      ? {
          id: idOf(chapter._id),
          title: chapter.title || '',
          slug: chapter.slug || '',
          active: chapter.active !== false,
          order: chapter.order || 0
        }
      : idOf(curriculum.chapter),
    subjectActive: subject ? subject.active !== false : undefined,
    chapterActive: chapter ? chapter.active !== false : undefined,
    active: curriculum.active !== false,
    subjectOrder: curriculum.subjectOrder || 0,
    chapterOrder: curriculum.chapterOrder || 0,
    assignedAt: curriculum.assignedAt || null,
    createdAt: curriculum.createdAt,
    updatedAt: curriculum.updatedAt
  };
}

function serializeNote(note, { includeContent = true } = {}) {
  if (!note) return null;
  const content = note.content || '';
  return {
    id: idOf(note._id),
    subject: serializeMinimalSubject(note.subject),
    chapter: note.chapter && typeof note.chapter === 'object'
      ? {
          id: idOf(note.chapter._id),
          title: note.chapter.title || '',
          slug: note.chapter.slug || '',
          active: note.chapter.active !== false
        }
      : idOf(note.chapter),
    title: note.title || '',
    summary: note.summary || '',
    codeExamples: includeContent ? note.codeExamples || '' : undefined,
    ...(includeContent ? { content } : { contentPreview: content.slice(0, 240) }),
    published: Boolean(note.published),
    active: note.active !== false,
    order: note.order || 0,
    createdAt: note.createdAt,
    updatedAt: note.updatedAt
  };
}

function typeAnswerFields(question) {
  if (question.questionType === 'MCQ') return ['correctOption', 'explanation'];
  if (question.questionType === 'ShortAnswer') return ['modelAnswer'];
  if (question.questionType === 'LongAnswer') return ['detailedAnswer', 'keyPoints'];
  if (question.questionType === 'Coding') return ['solutionCode', 'codingExplanation'];
  return [];
}

function serializeQuestion(question, { includeAnswers = false } = {}) {
  if (!question) return null;
  const output = {
    id: idOf(question._id),
    subject: serializeMinimalSubject(question.subject),
    chapter: question.chapter && typeof question.chapter === 'object'
      ? {
          id: idOf(question.chapter._id),
          title: question.chapter.title || '',
          slug: question.chapter.slug || '',
          active: question.chapter.active !== false
        }
      : idOf(question.chapter),
    questionType: question.questionType,
    questionText: question.questionText || '',
    difficulty: question.difficulty || 'Medium',
    marks: question.marks ?? 1,
    studentVisible: question.studentVisible !== false,
    examEligible: Boolean(question.examEligible),
    active: question.active !== false,
    order: question.order || 0,
    tags: Array.isArray(question.tags) ? question.tags : [],
    createdAt: question.createdAt,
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

  if (includeAnswers) {
    for (const field of typeAnswerFields(question)) {
      if (question[field] !== undefined) output[field] = question[field];
    }
  }

  return output;
}

async function loadActiveOwnershipForChapter(chapterId, res, { action = 'use' } = {}) {
  if (!isObjectId(chapterId)) {
    res.status(400).json({ message: 'Invalid chapter id' });
    return null;
  }

  const chapter = await LearningChapter.findById(chapterId).populate('subject', 'title slug active');
  if (!chapter) {
    res.status(404).json({ message: 'Chapter not found' });
    return null;
  }

  const subject = chapter.subject && typeof chapter.subject === 'object' ? chapter.subject : await LearningSubject.findById(chapter.subject);
  if (!subject) {
    res.status(404).json({ message: 'Subject not found' });
    return null;
  }

  if (String(chapter.subject?._id || chapter.subject) !== String(subject._id)) {
    res.status(409).json({ message: 'Chapter ownership is invalid' });
    return null;
  }

  if (chapter.active === false || subject.active === false) {
    res.status(409).json({ message: `Cannot ${action} under an inactive subject or chapter` });
    return null;
  }

  return { chapter, subject };
}

async function verifyActiveHierarchy(subjectId, chapterId, res, action) {
  const chapter = await LearningChapter.findById(chapterId).populate('subject', 'title slug active');
  if (!chapter) {
    res.status(404).json({ message: 'Chapter not found' });
    return false;
  }
  const subject = chapter.subject && typeof chapter.subject === 'object' ? chapter.subject : await LearningSubject.findById(chapter.subject);
  if (!subject) {
    res.status(404).json({ message: 'Subject not found' });
    return false;
  }
  if (String(subject._id) !== String(subjectId) || String(chapter.subject?._id || chapter.subject) !== String(subjectId)) {
    res.status(409).json({ message: 'Ownership hierarchy is invalid' });
    return false;
  }
  if (chapter.active === false || subject.active === false) {
    res.status(409).json({ message: `Cannot ${action} while the parent subject or chapter is inactive` });
    return false;
  }
  return true;
}

async function loadActiveCourse(courseId, res, { action = 'use' } = {}) {
  if (!isObjectId(courseId)) {
    res.status(400).json({ message: 'Invalid course id' });
    return null;
  }

  const course = await Course.findById(courseId);
  if (!course) {
    res.status(404).json({ message: 'Course not found' });
    return null;
  }

  if (!isCourseActive(course)) {
    res.status(409).json({ message: `Cannot ${action} for an inactive course` });
    return null;
  }

  return course;
}

async function loadActiveCurriculumOwnership({ courseId, chapterId }, res, { action = 'assign this chapter' } = {}) {
  const course = await loadActiveCourse(courseId, res, { action });
  if (!course) return null;

  const ownership = await loadActiveOwnershipForChapter(chapterId, res, { action });
  if (!ownership) return null;

  return { course, ...ownership };
}

async function verifyCourseCurriculumHierarchy(curriculum, res, action) {
  const course = await Course.findById(curriculum.course);
  if (!course) {
    res.status(404).json({ message: 'Course not found' });
    return false;
  }
  if (!isCourseActive(course)) {
    res.status(409).json({ message: `Cannot ${action} while the course is inactive` });
    return false;
  }

  const chapter = await LearningChapter.findById(curriculum.chapter);
  if (!chapter) {
    res.status(404).json({ message: 'Chapter not found' });
    return false;
  }

  const subject = await LearningSubject.findById(curriculum.subject);
  if (!subject) {
    res.status(404).json({ message: 'Subject not found' });
    return false;
  }

  if (String(chapter.subject) !== String(subject._id)) {
    res.status(409).json({ message: 'Course curriculum ownership hierarchy is invalid' });
    return false;
  }

  if (subject.active === false || chapter.active === false) {
    res.status(409).json({ message: `Cannot ${action} while the parent subject or chapter is inactive` });
    return false;
  }

  return true;
}

async function findCurriculumSearchIds(search) {
  const regex = new RegExp(escapeRegex(search), 'i');
  const [subjects, chapters] = await Promise.all([
    LearningSubject.find({ $or: [{ title: regex }, { slug: regex }, { category: regex }] }).select('_id'),
    LearningChapter.find({ $or: [{ title: regex }, { slug: regex }] }).select('_id')
  ]);

  return {
    subjectIds: subjects.map((subject) => subject._id),
    chapterIds: chapters.map((chapter) => chapter._id)
  };
}

async function populateCourseCurriculum(query) {
  return query
    .populate('course', 'title name active status')
    .populate('subject', 'title slug active')
    .populate('chapter', 'title slug active order');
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

function validationMessage(error) {
  if (error?.name === 'ValidationError') return Object.values(error.errors).map((item) => item.message).join(', ');
  return 'Invalid request data';
}

export async function listLearningSubjects(req, res) {
  try {
    const filter = {};
    const pageInfo = parsePagination(req.query);
    if (pageInfo.error) return res.status(400).json({ message: pageInfo.error });

    const activeError = parseActiveFilter(req.query, filter);
    if (activeError) return res.status(400).json({ message: activeError });

    if (req.query.category !== undefined) {
      const category = cleanString(req.query.category, CATEGORY_LIMIT, 'category');
      if (category.error) return res.status(400).json({ message: category.error });
      filter.category = category.value;
    }

    const searchError = applySearchFilter(req.query, filter, ['title', 'slug', 'category']);
    if (searchError) return res.status(400).json({ message: searchError });

    const sortInfo = buildSort(req.query, subjectSortFields);
    if (sortInfo.error) return res.status(400).json({ message: sortInfo.error });

    const [subjects, total] = await Promise.all([
      LearningSubject.find(filter).sort(sortInfo.sort).skip(pageInfo.skip).limit(pageInfo.limit),
      LearningSubject.countDocuments(filter)
    ]);

    sendPaged(res, 'subjects', subjects.map(serializeSubject), { page: pageInfo.page, limit: pageInfo.limit, total });
  } catch (error) {
    res.status(500).json({ message: 'Unable to list subjects' });
  }
}

export async function createLearningSubject(req, res) {
  try {
    const { payload, error } = buildSubjectPayload(req.body || {}, { requireTitleAndSlug: true });
    if (error) return res.status(400).json({ message: error });

    const subject = await LearningSubject.create({
      title: payload.title,
      slug: payload.slug,
      description: payload.description ?? '',
      category: payload.category ?? '',
      active: payload.active ?? true,
      order: payload.order ?? 0
    });

    res.status(201).json({ subject: serializeSubject(subject) });
  } catch (error) {
    if (isDuplicateKey(error)) return sendDuplicate(res, 'Subject slug already exists');
    if (isValidationError(error)) return res.status(400).json({ message: validationMessage(error) });
    res.status(500).json({ message: 'Unable to create subject' });
  }
}

export async function getLearningSubject(req, res) {
  try {
    if (!isObjectId(req.params.subjectId)) return res.status(400).json({ message: 'Invalid subject id' });
    const subject = await LearningSubject.findById(req.params.subjectId);
    if (!subject) return res.status(404).json({ message: 'Subject not found' });
    res.json({ subject: serializeSubject(subject) });
  } catch (error) {
    res.status(500).json({ message: 'Unable to load subject' });
  }
}

export async function updateLearningSubject(req, res) {
  try {
    if (!isObjectId(req.params.subjectId)) return res.status(400).json({ message: 'Invalid subject id' });

    const { payload, error } = buildSubjectPayload(req.body || {});
    if (error) return res.status(400).json({ message: error });
    if (!Object.keys(payload).length) return res.status(400).json({ message: 'Update payload is required' });

    const subject = await LearningSubject.findByIdAndUpdate(req.params.subjectId, { $set: payload }, {
      returnDocument: 'after',
      runValidators: true,
      context: 'query'
    });

    if (!subject) return res.status(404).json({ message: 'Subject not found' });
    res.json({ subject: serializeSubject(subject) });
  } catch (error) {
    if (isDuplicateKey(error)) return sendDuplicate(res, 'Subject slug already exists');
    if (isValidationError(error)) return res.status(400).json({ message: validationMessage(error) });
    res.status(500).json({ message: 'Unable to update subject' });
  }
}

export async function archiveLearningSubject(req, res) {
  try {
    if (!isObjectId(req.params.subjectId)) return res.status(400).json({ message: 'Invalid subject id' });

    const subject = await LearningSubject.findByIdAndUpdate(req.params.subjectId, { $set: { active: false } }, {
      returnDocument: 'after',
      runValidators: true,
      context: 'query'
    });

    if (!subject) return res.status(404).json({ message: 'Subject not found' });
    // Inactive Subjects cannot receive new Chapter assignments unless a later
    // admin action explicitly reactivates the Subject.
    res.json({ subject: serializeSubject(subject) });
  } catch (error) {
    res.status(500).json({ message: 'Unable to archive subject' });
  }
}

export async function listLearningChaptersForSubject(req, res) {
  try {
    if (!isObjectId(req.params.subjectId)) return res.status(400).json({ message: 'Invalid subject id' });

    const subject = await LearningSubject.findById(req.params.subjectId);
    if (!subject) return res.status(404).json({ message: 'Subject not found' });

    const filter = { subject: subject._id };
    const pageInfo = parsePagination(req.query);
    if (pageInfo.error) return res.status(400).json({ message: pageInfo.error });

    const activeError = parseActiveFilter(req.query, filter);
    if (activeError) return res.status(400).json({ message: activeError });

    const searchError = applySearchFilter(req.query, filter, ['title', 'slug']);
    if (searchError) return res.status(400).json({ message: searchError });

    const sortInfo = buildSort(req.query, chapterSortFields);
    if (sortInfo.error) return res.status(400).json({ message: sortInfo.error });

    const [chapters, total] = await Promise.all([
      LearningChapter.find(filter).populate('subject', 'title slug active').sort(sortInfo.sort).skip(pageInfo.skip).limit(pageInfo.limit),
      LearningChapter.countDocuments(filter)
    ]);

    sendPaged(res, 'chapters', chapters.map(serializeChapter), { page: pageInfo.page, limit: pageInfo.limit, total });
  } catch (error) {
    res.status(500).json({ message: 'Unable to list chapters' });
  }
}

export async function createLearningChapter(req, res) {
  try {
    if (!isObjectId(req.params.subjectId)) return res.status(400).json({ message: 'Invalid subject id' });

    const subject = await LearningSubject.findById(req.params.subjectId);
    if (!subject) return res.status(404).json({ message: 'Subject not found' });
    if (subject.active === false) return res.status(409).json({ message: 'Cannot create a chapter under an inactive subject' });

    const { payload, error } = buildChapterPayload(req.body || {}, { requireTitleAndSlug: true });
    if (error) return res.status(400).json({ message: error });

    const chapter = await LearningChapter.create({
      subject: subject._id,
      title: payload.title,
      slug: payload.slug,
      description: payload.description ?? '',
      active: payload.active ?? true,
      order: payload.order ?? 0
    });

    const populated = await LearningChapter.findById(chapter._id).populate('subject', 'title slug active');
    res.status(201).json({ chapter: serializeChapter(populated) });
  } catch (error) {
    if (isDuplicateKey(error)) return sendDuplicate(res, 'Chapter slug already exists for this subject');
    if (isValidationError(error)) return res.status(400).json({ message: validationMessage(error) });
    res.status(500).json({ message: 'Unable to create chapter' });
  }
}

export async function getLearningChapter(req, res) {
  try {
    if (!isObjectId(req.params.chapterId)) return res.status(400).json({ message: 'Invalid chapter id' });

    const chapter = await LearningChapter.findById(req.params.chapterId).populate('subject', 'title slug active');
    if (!chapter) return res.status(404).json({ message: 'Chapter not found' });
    res.json({ chapter: serializeChapter(chapter) });
  } catch (error) {
    res.status(500).json({ message: 'Unable to load chapter' });
  }
}

export async function updateLearningChapter(req, res) {
  try {
    if (!isObjectId(req.params.chapterId)) return res.status(400).json({ message: 'Invalid chapter id' });

    const { payload, error } = buildChapterPayload(req.body || {});
    if (error) return res.status(400).json({ message: error });
    if (!Object.keys(payload).length) return res.status(400).json({ message: 'Update payload is required' });

    const existing = await LearningChapter.findById(req.params.chapterId);
    if (!existing) return res.status(404).json({ message: 'Chapter not found' });

    if (payload.active === true) {
      const subject = await LearningSubject.findById(existing.subject);
      if (!subject) return res.status(404).json({ message: 'Subject not found' });
      if (subject.active === false) return res.status(409).json({ message: 'Cannot reactivate a chapter under an inactive subject' });
    }

    const chapter = await LearningChapter.findByIdAndUpdate(existing._id, { $set: payload }, {
      returnDocument: 'after',
      runValidators: true,
      context: 'query'
    }).populate('subject', 'title slug active');

    res.json({ chapter: serializeChapter(chapter) });
  } catch (error) {
    if (isDuplicateKey(error)) return sendDuplicate(res, 'Chapter slug already exists for this subject');
    if (isValidationError(error)) return res.status(400).json({ message: validationMessage(error) });
    res.status(500).json({ message: 'Unable to update chapter' });
  }
}

export async function archiveLearningChapter(req, res) {
  try {
    if (!isObjectId(req.params.chapterId)) return res.status(400).json({ message: 'Invalid chapter id' });

    const chapter = await LearningChapter.findByIdAndUpdate(req.params.chapterId, { $set: { active: false } }, {
      returnDocument: 'after',
      runValidators: true,
      context: 'query'
    }).populate('subject', 'title slug active');

    if (!chapter) return res.status(404).json({ message: 'Chapter not found' });
    res.json({ chapter: serializeChapter(chapter) });
  } catch (error) {
    res.status(500).json({ message: 'Unable to archive chapter' });
  }
}

export async function listSharedNotesForChapter(req, res) {
  try {
    if (!isObjectId(req.params.chapterId)) return res.status(400).json({ message: 'Invalid chapter id' });

    const chapter = await LearningChapter.findById(req.params.chapterId);
    if (!chapter) return res.status(404).json({ message: 'Chapter not found' });

    const filter = { subject: chapter.subject, chapter: chapter._id };
    const pageInfo = parsePagination(req.query);
    if (pageInfo.error) return res.status(400).json({ message: pageInfo.error });

    for (const field of ['active', 'published']) {
      const error = parseBooleanFilter(req.query, field, filter);
      if (error) return res.status(400).json({ message: error });
    }

    const searchError = applySearchFilter(req.query, filter, ['title']);
    if (searchError) return res.status(400).json({ message: searchError });

    const sortInfo = buildSort(req.query, noteSortFields);
    if (sortInfo.error) return res.status(400).json({ message: sortInfo.error });

    const [notes, total] = await Promise.all([
      SharedNote.find(filter)
        .populate('subject', 'title slug active')
        .populate('chapter', 'title slug active')
        .sort(sortInfo.sort)
        .skip(pageInfo.skip)
        .limit(pageInfo.limit),
      SharedNote.countDocuments(filter)
    ]);

    sendPaged(res, 'notes', notes.map((note) => serializeNote(note, { includeContent: false })), {
      page: pageInfo.page,
      limit: pageInfo.limit,
      total
    });
  } catch (error) {
    res.status(500).json({ message: 'Unable to list shared notes' });
  }
}

export async function createSharedNote(req, res) {
  try {
    const ownership = await loadActiveOwnershipForChapter(req.params.chapterId, res, { action: 'create a shared note' });
    if (!ownership) return;

    const { payload, error } = buildSharedNotePayload(req.body || {}, { requireTitleAndContent: true });
    if (error) return res.status(400).json({ message: error });

    const adminId = getAdminId(req);
    const note = await SharedNote.create({
      subject: ownership.subject._id,
      chapter: ownership.chapter._id,
      title: payload.title,
      content: payload.content,
      published: payload.published ?? false,
      active: payload.active ?? true,
      order: payload.order ?? 0,
      ...(adminId ? { createdBy: adminId, updatedBy: adminId } : {})
    });

    const populated = await SharedNote.findById(note._id)
      .populate('subject', 'title slug active')
      .populate('chapter', 'title slug active');
    res.status(201).json({ note: serializeNote(populated) });
  } catch (error) {
    if (isDuplicateKey(error)) return sendDuplicate(res, 'Shared note already exists');
    if (isValidationError(error)) return res.status(400).json({ message: validationMessage(error) });
    res.status(500).json({ message: 'Unable to create shared note' });
  }
}

export async function getSharedNote(req, res) {
  try {
    if (!isObjectId(req.params.noteId)) return res.status(400).json({ message: 'Invalid note id' });

    const note = await SharedNote.findById(req.params.noteId)
      .populate('subject', 'title slug active')
      .populate('chapter', 'title slug active');
    if (!note) return res.status(404).json({ message: 'Shared note not found' });

    res.json({ note: serializeNote(note) });
  } catch (error) {
    res.status(500).json({ message: 'Unable to load shared note' });
  }
}

export async function updateSharedNote(req, res) {
  try {
    if (!isObjectId(req.params.noteId)) return res.status(400).json({ message: 'Invalid note id' });

    const { payload, error } = buildSharedNotePayload(req.body || {});
    if (error) return res.status(400).json({ message: error });
    if (!Object.keys(payload).length) return res.status(400).json({ message: 'Update payload is required' });

    const existing = await SharedNote.findById(req.params.noteId);
    if (!existing) return res.status(404).json({ message: 'Shared note not found' });

    if (payload.active === true || payload.published === true) {
      const ok = await verifyActiveHierarchy(existing.subject, existing.chapter, res, 'activate or publish this note');
      if (!ok) return;
    }

    const adminId = getAdminId(req);
    const update = { ...payload, ...(adminId ? { updatedBy: adminId } : {}) };
    const note = await SharedNote.findByIdAndUpdate(existing._id, { $set: update }, {
      returnDocument: 'after',
      runValidators: true,
      context: 'query'
    })
      .populate('subject', 'title slug active')
      .populate('chapter', 'title slug active');

    res.json({ note: serializeNote(note) });
  } catch (error) {
    if (isDuplicateKey(error)) return sendDuplicate(res, 'Shared note already exists');
    if (isValidationError(error)) return res.status(400).json({ message: validationMessage(error) });
    res.status(500).json({ message: 'Unable to update shared note' });
  }
}

export async function archiveSharedNote(req, res) {
  try {
    if (!isObjectId(req.params.noteId)) return res.status(400).json({ message: 'Invalid note id' });

    const adminId = getAdminId(req);
    const note = await SharedNote.findByIdAndUpdate(req.params.noteId, {
      $set: {
        active: false,
        published: false,
        ...(adminId ? { updatedBy: adminId } : {})
      }
    }, {
      returnDocument: 'after',
      runValidators: true,
      context: 'query'
    })
      .populate('subject', 'title slug active')
      .populate('chapter', 'title slug active');

    if (!note) return res.status(404).json({ message: 'Shared note not found' });
    res.json({ note: serializeNote(note) });
  } catch (error) {
    res.status(500).json({ message: 'Unable to archive shared note' });
  }
}

export async function listSharedQuestionsForChapter(req, res) {
  try {
    if (!isObjectId(req.params.chapterId)) return res.status(400).json({ message: 'Invalid chapter id' });

    const chapter = await LearningChapter.findById(req.params.chapterId);
    if (!chapter) return res.status(404).json({ message: 'Chapter not found' });

    const filter = { subject: chapter.subject, chapter: chapter._id };
    const pageInfo = parsePagination(req.query);
    if (pageInfo.error) return res.status(400).json({ message: pageInfo.error });

    if (req.query.questionType !== undefined) {
      if (!SHARED_QUESTION_TYPES.includes(req.query.questionType)) return res.status(400).json({ message: 'Invalid questionType' });
      filter.questionType = req.query.questionType;
    }

    if (req.query.difficulty !== undefined) {
      if (!DIFFICULTIES.includes(req.query.difficulty)) return res.status(400).json({ message: 'Invalid difficulty' });
      filter.difficulty = req.query.difficulty;
    }

    for (const field of ['active', 'studentVisible', 'examEligible']) {
      const error = parseBooleanFilter(req.query, field, filter);
      if (error) return res.status(400).json({ message: error });
    }

    const searchError = applySearchFilter(req.query, filter, ['questionText', 'tags']);
    if (searchError) return res.status(400).json({ message: searchError });

    const sortInfo = buildQuestionSort(req.query);
    if (sortInfo.error) return res.status(400).json({ message: sortInfo.error });

    const [questions, total] = await Promise.all([
      SharedQuestion.find(filter)
        .populate('subject', 'title slug active')
        .populate('chapter', 'title slug active')
        .sort(sortInfo.sort)
        .skip(pageInfo.skip)
        .limit(pageInfo.limit),
      SharedQuestion.countDocuments(filter)
    ]);

    sendPaged(res, 'questions', questions.map((question) => serializeQuestion(question)), {
      page: pageInfo.page,
      limit: pageInfo.limit,
      total
    });
  } catch (error) {
    res.status(500).json({ message: 'Unable to list shared questions' });
  }
}

export async function createSharedQuestion(req, res) {
  try {
    const ownership = await loadActiveOwnershipForChapter(req.params.chapterId, res, { action: 'create a shared question' });
    if (!ownership) return;

    const { payload, error } = buildSharedQuestionPayload(req.body || {}, { mode: 'create' });
    if (error) return res.status(400).json({ message: error });

    const adminId = getAdminId(req);
    const question = await SharedQuestion.create({
      subject: ownership.subject._id,
      chapter: ownership.chapter._id,
      questionType: payload.questionType,
      questionText: payload.questionText,
      difficulty: payload.difficulty ?? 'Medium',
      marks: payload.marks ?? 1,
      studentVisible: payload.studentVisible ?? true,
      examEligible: payload.examEligible ?? false,
      active: payload.active ?? true,
      order: payload.order ?? 0,
      tags: payload.tags ?? [],
      ...Object.fromEntries(questionPayloadFields.filter((field) => payload[field] !== undefined).map((field) => [field, payload[field]])),
      ...(adminId ? { createdBy: adminId, updatedBy: adminId } : {})
    });

    const populated = await SharedQuestion.findById(question._id)
      .populate('subject', 'title slug active')
      .populate('chapter', 'title slug active');
    res.status(201).json({ question: serializeQuestion(populated) });
  } catch (error) {
    if (isDuplicateKey(error)) return sendDuplicate(res, 'Shared question already exists');
    if (isValidationError(error)) return res.status(400).json({ message: validationMessage(error) });
    res.status(500).json({ message: 'Unable to create shared question' });
  }
}

export async function getSharedQuestion(req, res) {
  try {
    if (!isObjectId(req.params.questionId)) return res.status(400).json({ message: 'Invalid question id' });

    const question = await SharedQuestion.findById(req.params.questionId)
      .select(answerFieldNames.map((field) => `+${field}`).join(' '))
      .populate('subject', 'title slug active')
      .populate('chapter', 'title slug active');
    if (!question) return res.status(404).json({ message: 'Shared question not found' });

    res.json({ question: serializeQuestion(question, { includeAnswers: true }) });
  } catch (error) {
    res.status(500).json({ message: 'Unable to load shared question' });
  }
}

export async function updateSharedQuestion(req, res) {
  try {
    if (!isObjectId(req.params.questionId)) return res.status(400).json({ message: 'Invalid question id' });

    const existing = await SharedQuestion.findById(req.params.questionId).select(answerFieldNames.map((field) => `+${field}`).join(' '));
    if (!existing) return res.status(404).json({ message: 'Shared question not found' });

    const { payload, error } = buildSharedQuestionPayload(req.body || {}, { mode: 'update', currentQuestion: existing });
    if (error) return res.status(400).json({ message: error });
    if (!Object.keys(payload).length) return res.status(400).json({ message: 'Update payload is required' });

    const finalType = payload.questionType || existing.questionType;
    const finalActive = payload.active ?? existing.active;
    if (payload.examEligible === true && (finalType !== 'MCQ' || finalActive === false)) {
      return res.status(400).json({ message: 'examEligible requires an active MCQ question' });
    }

    if (payload.active === true || payload.studentVisible === true || payload.examEligible === true) {
      const ok = await verifyActiveHierarchy(existing.subject, existing.chapter, res, 'activate, show, or exam-enable this question');
      if (!ok) return;
    }

    const adminId = getAdminId(req);
    const update = { ...payload, ...(adminId ? { updatedBy: adminId } : {}) };
    const question = await SharedQuestion.findByIdAndUpdate(existing._id, { $set: update }, {
      returnDocument: 'after',
      runValidators: true,
      context: 'query'
    })
      .populate('subject', 'title slug active')
      .populate('chapter', 'title slug active');

    res.json({ question: serializeQuestion(question) });
  } catch (error) {
    if (isDuplicateKey(error)) return sendDuplicate(res, 'Shared question already exists');
    if (isValidationError(error)) return res.status(400).json({ message: validationMessage(error) });
    res.status(500).json({ message: 'Unable to update shared question' });
  }
}

export async function archiveSharedQuestion(req, res) {
  try {
    if (!isObjectId(req.params.questionId)) return res.status(400).json({ message: 'Invalid question id' });

    const adminId = getAdminId(req);
    const question = await SharedQuestion.findByIdAndUpdate(req.params.questionId, {
      $set: {
        active: false,
        studentVisible: false,
        examEligible: false,
        ...(adminId ? { updatedBy: adminId } : {})
      }
    }, {
      returnDocument: 'after',
      runValidators: true,
      context: 'query'
    })
      .populate('subject', 'title slug active')
      .populate('chapter', 'title slug active');

    if (!question) return res.status(404).json({ message: 'Shared question not found' });
    res.json({ question: serializeQuestion(question) });
  } catch (error) {
    res.status(500).json({ message: 'Unable to archive shared question' });
  }
}

export async function listCourseCurriculumForAdmin(req, res) {
  try {
    if (!isObjectId(req.params.courseId)) return res.status(400).json({ message: 'Invalid course id' });

    const course = await Course.findById(req.params.courseId);
    if (!course) return res.status(404).json({ message: 'Course not found' });

    const filter = { course: course._id };
    const pageInfo = parsePagination(req.query);
    if (pageInfo.error) return res.status(400).json({ message: pageInfo.error });

    for (const field of ['active', 'includeInactiveParents']) {
      if (req.query[field] !== undefined) {
        const parsed = cleanBoolean(req.query[field], field);
        if (parsed.error) return res.status(400).json({ message: parsed.error });
        if (field === 'active') filter.active = parsed.value;
      }
    }

    if (req.query.subjectId !== undefined) {
      if (!isObjectId(req.query.subjectId)) return res.status(400).json({ message: 'Invalid subjectId' });
      filter.subject = req.query.subjectId;
    }

    if (req.query.chapterId !== undefined) {
      if (!isObjectId(req.query.chapterId)) return res.status(400).json({ message: 'Invalid chapterId' });
      filter.chapter = req.query.chapterId;
    }

    if (req.query.search !== undefined && req.query.search !== '') {
      const search = cleanString(req.query.search, SEARCH_LIMIT, 'search');
      if (search.error) return res.status(400).json({ message: search.error });
      if (search.value) {
        const { subjectIds, chapterIds } = await findCurriculumSearchIds(search.value);
        filter.$or = [{ subject: { $in: subjectIds } }, { chapter: { $in: chapterIds } }];
      }
    }

    if (req.query.includeInactiveParents === 'false') {
      const [activeSubjects, activeChapters] = await Promise.all([
        LearningSubject.find({ active: true }).select('_id'),
        LearningChapter.find({ active: true }).select('_id')
      ]);
      filter.subject = filter.subject
        ? { $in: activeSubjects.map((subject) => subject._id).filter((id) => String(id) === String(filter.subject)) }
        : { $in: activeSubjects.map((subject) => subject._id) };
      filter.chapter = filter.chapter
        ? { $in: activeChapters.map((chapter) => chapter._id).filter((id) => String(id) === String(filter.chapter)) }
        : { $in: activeChapters.map((chapter) => chapter._id) };
    }

    const sortInfo = buildCourseCurriculumSort(req.query);
    if (sortInfo.error) return res.status(400).json({ message: sortInfo.error });

    const [curricula, total] = await Promise.all([
      populateCourseCurriculum(
        CourseCurriculum.find(filter).sort(sortInfo.sort).skip(pageInfo.skip).limit(pageInfo.limit)
      ),
      CourseCurriculum.countDocuments(filter)
    ]);

    sendPaged(res, 'curricula', curricula.map(serializeCourseCurriculum), {
      page: pageInfo.page,
      limit: pageInfo.limit,
      total
    });
  } catch (error) {
    res.status(500).json({ message: 'Unable to list course curriculum' });
  }
}

export async function createCourseCurriculumForAdmin(req, res) {
  try {
    const { payload, error } = buildCourseCurriculumCreatePayload(req.body || {});
    if (error) return res.status(400).json({ message: error });

    const ownership = await loadActiveCurriculumOwnership({
      courseId: req.params.courseId,
      chapterId: payload.chapterId
    }, res, { action: 'assign curriculum' });
    if (!ownership) return;

    const existing = await CourseCurriculum.exists({
      course: ownership.course._id,
      subject: ownership.subject._id,
      chapter: ownership.chapter._id
    });
    if (existing) {
      return res.status(409).json({ message: 'Course curriculum assignment already exists; reactivate it with PATCH if needed' });
    }

    const adminId = getAdminId(req);
    const curriculum = await CourseCurriculum.create({
      course: ownership.course._id,
      subject: ownership.subject._id,
      chapter: ownership.chapter._id,
      active: payload.active ?? true,
      subjectOrder: payload.subjectOrder ?? 0,
      chapterOrder: payload.chapterOrder ?? 0,
      ...(adminId ? { assignedBy: adminId } : {})
    });

    const populated = await populateCourseCurriculum(CourseCurriculum.findById(curriculum._id));
    res.status(201).json({ curriculum: serializeCourseCurriculum(populated) });
  } catch (error) {
    if (isDuplicateKey(error)) {
      return sendDuplicate(res, 'Course curriculum assignment already exists; reactivate it with PATCH if needed');
    }
    if (isValidationError(error)) return res.status(400).json({ message: validationMessage(error) });
    res.status(500).json({ message: 'Unable to create course curriculum assignment' });
  }
}

export async function getCourseCurriculumForAdmin(req, res) {
  try {
    if (!isObjectId(req.params.curriculumId)) return res.status(400).json({ message: 'Invalid curriculum id' });

    const curriculum = await populateCourseCurriculum(CourseCurriculum.findById(req.params.curriculumId));
    if (!curriculum) return res.status(404).json({ message: 'Course curriculum assignment not found' });

    res.json({ curriculum: serializeCourseCurriculum(curriculum) });
  } catch (error) {
    res.status(500).json({ message: 'Unable to load course curriculum assignment' });
  }
}

export async function updateCourseCurriculumForAdmin(req, res) {
  try {
    if (!isObjectId(req.params.curriculumId)) return res.status(400).json({ message: 'Invalid curriculum id' });

    const { payload, error } = buildCourseCurriculumUpdatePayload(req.body || {});
    if (error) return res.status(400).json({ message: error });
    if (!Object.keys(payload).length) return res.status(400).json({ message: 'Update payload is required' });

    const existing = await CourseCurriculum.findById(req.params.curriculumId);
    if (!existing) return res.status(404).json({ message: 'Course curriculum assignment not found' });

    if (payload.active === true) {
      const ok = await verifyCourseCurriculumHierarchy(existing, res, 'reactivate this assignment');
      if (!ok) return;
    }

    const curriculum = await populateCourseCurriculum(
      CourseCurriculum.findByIdAndUpdate(existing._id, { $set: payload }, {
        returnDocument: 'after',
        runValidators: true,
        context: 'query'
      })
    );

    res.json({ curriculum: serializeCourseCurriculum(curriculum) });
  } catch (error) {
    if (isDuplicateKey(error)) return sendDuplicate(res, 'Course curriculum assignment already exists');
    if (isValidationError(error)) return res.status(400).json({ message: validationMessage(error) });
    res.status(500).json({ message: 'Unable to update course curriculum assignment' });
  }
}

export async function archiveCourseCurriculumForAdmin(req, res) {
  try {
    if (!isObjectId(req.params.curriculumId)) return res.status(400).json({ message: 'Invalid curriculum id' });

    const curriculum = await populateCourseCurriculum(
      CourseCurriculum.findByIdAndUpdate(req.params.curriculumId, { $set: { active: false } }, {
        returnDocument: 'after',
        runValidators: true,
        context: 'query'
      })
    );

    if (!curriculum) return res.status(404).json({ message: 'Course curriculum assignment not found' });
    res.json({ curriculum: serializeCourseCurriculum(curriculum) });
  } catch (error) {
    res.status(500).json({ message: 'Unable to archive course curriculum assignment' });
  }
}
