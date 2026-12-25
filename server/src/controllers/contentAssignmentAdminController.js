import mongoose from 'mongoose';
import { CourseCurriculum } from '../models/CourseCurriculum.js';
import { NoteAssignment } from '../models/NoteAssignment.js';
import { QuestionAssignment } from '../models/QuestionAssignment.js';
import { SharedNote } from '../models/SharedNote.js';
import { SHARED_QUESTION_TYPES, SharedQuestion } from '../models/SharedQuestion.js';
import { escapeRegex } from '../utils/safeRegex.js';
import { enumOrThrow } from '../utils/validators.js';

const DIFFICULTIES = ['Easy', 'Medium', 'Hard'];
const objectId = (value) => mongoose.Types.ObjectId.isValid(value);
const text = (value) => String(value ?? '').trim();
const answerProjection = '+correctOption +explanation +modelAnswer +detailedAnswer +keyPoints +solutionCode +codingExplanation';
const questionSortFields = new Set(['createdAt', 'updatedAt', 'questionType', 'difficulty', 'marks', 'questionText', 'order']);
const noteSortFields = new Set(['createdAt', 'updatedAt', 'title', 'order']);

function pageInfo(query) {
  const page = Math.max(Number.parseInt(query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(Number.parseInt(query.limit, 10) || 20, 1), 100);
  return { page, limit, skip: (page - 1) * limit };
}

function assignmentRows(body) {
  return Array.isArray(body.assignments) ? body.assignments : [];
}

async function validateLocations(rows) {
  if (!rows.length) return { error: 'At least one Course–Subject–Chapter assignment is required' };
  const normalized = [];
  const seen = new Set();
  for (const row of rows) {
    if (![row.course, row.subject, row.chapter].every(objectId)) return { error: 'Every assignment requires valid course, subject, and chapter ids' };
    const key = `${row.course}:${row.subject}:${row.chapter}`;
    if (seen.has(key)) return { error: 'Duplicate assignment locations are not allowed' };
    seen.add(key);
    const valid = await CourseCurriculum.exists({
      course: row.course, subject: row.subject, chapter: row.chapter, active: true
    });
    if (!valid) return { error: 'An assignment location is not active in CourseCurriculum' };
    normalized.push({ course: row.course, subject: row.subject, chapter: row.chapter, active: row.active !== false });
  }
  return { rows: normalized };
}

function questionPayload(body, updating = false) {
  const type = body.questionType;
  if (!SHARED_QUESTION_TYPES.includes(type)) return { error: 'Select a valid question type' };
  const questionText = text(body.questionText);
  if (!questionText) return { error: 'Question text is required' };
  if (!DIFFICULTIES.includes(body.difficulty || 'Medium')) return { error: 'Select a valid difficulty' };
  const base = {
    questionType: type,
    questionText,
    difficulty: body.difficulty || 'Medium',
    marks: Number(body.marks ?? 1),
    examEligible: type === 'MCQ' && body.examEligible === true,
    studentVisible: body.studentVisible !== false,
    active: body.active !== false,
    tags: Array.isArray(body.tags) ? body.tags.map(text).filter(Boolean) : []
  };
  if (!Number.isFinite(base.marks) || base.marks < 0 || base.marks > 100) return { error: 'Marks must be between 0 and 100' };
  if (type === 'MCQ') {
    base.options = Array.isArray(body.options) ? body.options.map(text).filter(Boolean) : [];
    if (base.options.length < 2 || base.options.length > 6) return { error: 'MCQ requires 2 to 6 options' };
    base.correctOption = Number(body.correctOption);
    if (!Number.isInteger(base.correctOption) || base.correctOption < 0 || base.correctOption >= base.options.length) return { error: 'Select the correct option' };
    base.explanation = text(body.explanation);
  } else if (type === 'ShortAnswer') {
    base.modelAnswer = text(body.modelAnswer);
    if (!base.modelAnswer) return { error: 'Model answer is required' };
  } else if (type === 'LongAnswer') {
    base.detailedAnswer = text(body.detailedAnswer);
    if (!base.detailedAnswer) return { error: 'Detailed answer is required' };
  } else {
    Object.assign(base, {
      title: text(body.title) || questionText.slice(0, 300),
      programmingLanguage: text(body.programmingLanguage),
      problemStatement: text(body.problemStatement),
      inputDescription: text(body.inputDescription),
      outputDescription: text(body.outputDescription),
      examples: text(body.examples),
      constraints: text(body.constraints),
      solutionCode: text(body.solutionCode),
      codingExplanation: text(body.codingExplanation)
    });
    if (!base.title || !base.programmingLanguage || !base.problemStatement || !base.solutionCode) {
      return { error: 'Coding title, language, problem statement, and solution code are required' };
    }
  }
  return { payload: base };
}

function notePayload(body) {
  const payload = {
    title: text(body.title),
    summary: text(body.summary),
    content: text(body.content),
    codeExamples: text(body.codeExamples),
    published: body.published === true,
    active: body.active !== false,
    order: Number(body.order ?? 0)
  };
  if (!payload.title) return { error: 'Note title is required' };
  if (!payload.content) return { error: 'Note content is required' };
  if (!Number.isInteger(payload.order) || payload.order < 0) return { error: 'Order must be a non-negative integer' };
  return { payload };
}

function sortFrom(query, allowed, fallback = 'updatedAt') {
  const field = allowed.has(query.sortBy) ? query.sortBy : fallback;
  return { [field]: query.sortOrder === 'asc' ? 1 : -1, _id: 1 };
}

function serializeAdminQuestion(question) {
  const output = {
    id: question._id, _id: question._id, questionType: question.questionType,
    questionText: question.questionText, title: question.title || '', difficulty: question.difficulty,
    marks: question.marks, studentVisible: question.studentVisible, examEligible: question.examEligible,
    active: question.active, order: question.order, tags: question.tags || [], createdAt: question.createdAt, updatedAt: question.updatedAt
  };
  if (question.questionType === 'MCQ') Object.assign(output, { options: question.options || [], correctOption: question.correctOption, explanation: question.explanation || '' });
  if (question.questionType === 'ShortAnswer') output.modelAnswer = question.modelAnswer || '';
  if (question.questionType === 'LongAnswer') Object.assign(output, { detailedAnswer: question.detailedAnswer || '', keyPoints: question.keyPoints || [] });
  if (question.questionType === 'Coding') Object.assign(output, {
    programmingLanguage: question.programmingLanguage || '', problemStatement: question.problemStatement || '',
    inputDescription: question.inputDescription || '', outputDescription: question.outputDescription || '',
    examples: question.examples || '', constraints: question.constraints || '', starterCode: question.starterCode || '',
    solutionCode: question.solutionCode || '', codingExplanation: question.codingExplanation || '',
    sampleInput: question.sampleInput || '', sampleOutput: question.sampleOutput || ''
  });
  return output;
}

async function runTransaction(work) {
  const topologyType = mongoose.connection.client?.topology?.description?.type;
  if (topologyType === 'Single') return work(null);
  const session = await mongoose.startSession();
  try {
    let output;
    try {
      await session.withTransaction(async () => { output = await work(session); });
    } catch (error) {
      if (!/Transaction numbers are only allowed|replica set|mongos/i.test(error.message)) throw error;
      output = await work(null);
    }
    return output;
  } finally {
    await session.endSession();
  }
}

async function createAssignments(Model, ownerField, ownerId, rows, userId, session) {
  const created = [];
  const skipped = [];
  for (const row of rows) {
    const filter = { [ownerField]: ownerId, course: row.course, subject: row.subject, chapter: row.chapter };
    const existing = await Model.findOne(filter).session(session);
    if (existing) {
      if (!existing.active && row.active) {
        existing.active = true;
        existing.assignedBy = userId;
        existing.assignedAt = new Date();
        await existing.save({ session });
      }
      skipped.push(existing._id);
      continue;
    }
    const docs = await Model.create([{ ...filter, active: row.active, assignedBy: userId }], { session });
    created.push(docs[0]._id);
  }
  return { created: created.length, duplicatesSkipped: skipped.length };
}

export async function createCentralQuestion(req, res) {
  const checked = questionPayload(req.body || {});
  if (checked.error) return res.status(400).json({ message: checked.error });
  const locations = await validateLocations(assignmentRows(req.body || {}));
  if (locations.error) return res.status(400).json({ message: locations.error });
  try {
    const result = await runTransaction(async (session) => {
      const docs = await SharedQuestion.create([{ ...checked.payload, createdBy: req.user._id, updatedBy: req.user._id }], { session });
      const summary = await createAssignments(QuestionAssignment, 'question', docs[0]._id, locations.rows, req.user._id, session);
      return { question: docs[0], summary };
    });
    res.status(201).json({ question: result.question, summary: { questionCreated: 1, ...result.summary } });
  } catch (error) {
    res.status(error?.code === 11000 ? 409 : 500).json({ message: error?.code === 11000 ? 'Duplicate assignment' : error.message });
  }
}

export async function listCentralQuestions(req, res) {
  const { page, limit, skip } = pageInfo(req.query);
  const filter = {};
  const questionType = enumOrThrow(req.query.questionType, SHARED_QUESTION_TYPES, 'question type');
  const difficulty = enumOrThrow(req.query.difficulty, DIFFICULTIES, 'difficulty');
  if (questionType) filter.questionType = questionType;
  if (difficulty) filter.difficulty = difficulty;
  if (req.query.active === 'true' || req.query.active === 'false') filter.active = req.query.active === 'true';
  if (req.query.studentVisible === 'true' || req.query.studentVisible === 'false') filter.studentVisible = req.query.studentVisible === 'true';
  if (req.query.examEligible === 'true' || req.query.examEligible === 'false') filter.examEligible = req.query.examEligible === 'true';
  if (req.query.search) filter.questionText = { $regex: escapeRegex(req.query.search), $options: 'i' };
  const sort = sortFrom(req.query, questionSortFields);
  const [items, total] = await Promise.all([
    SharedQuestion.aggregate([
      { $match: filter }, { $sort: sort }, { $skip: skip }, { $limit: limit },
      { $lookup: { from: 'questionassignments', localField: '_id', foreignField: 'question', as: 'assignments' } },
      { $addFields: { assignmentCount: { $size: '$assignments' } } },
      { $project: { assignments: 0, correctOption: 0, explanation: 0, modelAnswer: 0, detailedAnswer: 0, solutionCode: 0, codingExplanation: 0 } }
    ]),
    SharedQuestion.countDocuments(filter)
  ]);
  res.json({ questions: items, page, limit, total, totalPages: Math.max(Math.ceil(total / limit), 1) });
}

export async function getCentralQuestion(req, res) {
  if (!objectId(req.params.questionId)) return res.status(400).json({ message: 'Invalid question id' });
  const question = await SharedQuestion.findById(req.params.questionId).select(answerProjection);
  if (!question) return res.status(404).json({ message: 'Question not found' });
  res.json({ question: serializeAdminQuestion(question) });
}

export async function updateCentralQuestion(req, res) {
  if (!objectId(req.params.questionId)) return res.status(400).json({ message: 'Invalid question id' });
  const checked = questionPayload(req.body || {}, true);
  if (checked.error) return res.status(400).json({ message: checked.error });
  const question = await SharedQuestion.findById(req.params.questionId).select(answerProjection);
  if (!question) return res.status(404).json({ message: 'Question not found' });
  Object.assign(question, checked.payload, { updatedBy: req.user._id });
  await question.save();
  res.json({ question: serializeAdminQuestion(question) });
}

export async function createQuestionAssignments(req, res) {
  if (!objectId(req.params.questionId) || !await SharedQuestion.exists({ _id: req.params.questionId })) return res.status(404).json({ message: 'Question not found' });
  const locations = await validateLocations(assignmentRows(req.body || {}));
  if (locations.error) return res.status(400).json({ message: locations.error });
  const summary = await createAssignments(QuestionAssignment, 'question', req.params.questionId, locations.rows, req.user._id, null);
  res.status(201).json({ summary });
}

async function listAssignments(Model, ownerField, id, res) {
  if (!objectId(id)) return res.status(400).json({ message: 'Invalid content id' });
  const assignments = await Model.find({ [ownerField]: id })
    .populate('course', 'title name').populate('subject', 'title').populate('chapter', 'title')
    .sort({ active: -1, createdAt: 1 });
  res.json({ assignments });
}

export const listQuestionAssignments = (req, res) => listAssignments(QuestionAssignment, 'question', req.params.questionId, res);
export const listNoteAssignments = (req, res) => listAssignments(NoteAssignment, 'note', req.params.noteId, res);

async function changeAssignment(Model, req, res, remove = false) {
  if (!objectId(req.params.assignmentId)) return res.status(400).json({ message: 'Invalid assignment id' });
  const assignment = await Model.findByIdAndUpdate(req.params.assignmentId, { $set: { active: remove ? false : req.body.active === true } }, { returnDocument: 'after' });
  if (!assignment) return res.status(404).json({ message: 'Assignment not found' });
  res.json({ assignment, message: remove ? 'Assignment removed; central content retained' : 'Assignment status updated' });
}
export const updateQuestionAssignment = (req, res) => changeAssignment(QuestionAssignment, req, res);
export const removeQuestionAssignment = (req, res) => changeAssignment(QuestionAssignment, req, res, true);
export const updateNoteAssignment = (req, res) => changeAssignment(NoteAssignment, req, res);
export const removeNoteAssignment = (req, res) => changeAssignment(NoteAssignment, req, res, true);

export async function createCentralNote(req, res) {
  const checked = notePayload(req.body || {});
  if (checked.error) return res.status(400).json({ message: checked.error });
  const locations = await validateLocations(assignmentRows(req.body || {}));
  if (locations.error) return res.status(400).json({ message: locations.error });
  const result = await runTransaction(async (session) => {
    const docs = await SharedNote.create([{ ...checked.payload, createdBy: req.user._id, updatedBy: req.user._id }], { session });
    const summary = await createAssignments(NoteAssignment, 'note', docs[0]._id, locations.rows, req.user._id, session);
    return { note: docs[0], summary };
  });
  res.status(201).json({ note: result.note, summary: { noteCreated: 1, ...result.summary } });
}

export async function listCentralNotes(req, res) {
  const { page, limit, skip } = pageInfo(req.query);
  const filter = {};
  if (req.query.published === 'true' || req.query.published === 'false') filter.published = req.query.published === 'true';
  if (req.query.active === 'true' || req.query.active === 'false') filter.active = req.query.active === 'true';
  if (req.query.search) filter.$or = ['title', 'summary'].map((field) => ({ [field]: { $regex: escapeRegex(req.query.search), $options: 'i' } }));
  const sort = sortFrom(req.query, noteSortFields);
  const [items, total] = await Promise.all([
    SharedNote.aggregate([
      { $match: filter }, { $sort: sort }, { $skip: skip }, { $limit: limit },
      { $lookup: { from: 'noteassignments', localField: '_id', foreignField: 'note', as: 'assignments' } },
      { $addFields: { assignmentCount: { $size: '$assignments' } } }, { $project: { assignments: 0, content: 0, codeExamples: 0 } }
    ]),
    SharedNote.countDocuments(filter)
  ]);
  res.json({ notes: items, page, limit, total, totalPages: Math.max(Math.ceil(total / limit), 1) });
}

export async function getCentralNote(req, res) {
  if (!objectId(req.params.noteId)) return res.status(400).json({ message: 'Invalid note id' });
  const note = await SharedNote.findById(req.params.noteId);
  if (!note) return res.status(404).json({ message: 'Note not found' });
  res.json({ note });
}

export async function updateCentralNote(req, res) {
  if (!objectId(req.params.noteId)) return res.status(400).json({ message: 'Invalid note id' });
  const checked = notePayload(req.body || {});
  if (checked.error) return res.status(400).json({ message: checked.error });
  const note = await SharedNote.findByIdAndUpdate(req.params.noteId, { $set: { ...checked.payload, updatedBy: req.user._id } }, { returnDocument: 'after', runValidators: true });
  if (!note) return res.status(404).json({ message: 'Note not found' });
  res.json({ note });
}

export async function createNoteAssignments(req, res) {
  if (!objectId(req.params.noteId) || !await SharedNote.exists({ _id: req.params.noteId })) return res.status(404).json({ message: 'Note not found' });
  const locations = await validateLocations(assignmentRows(req.body || {}));
  if (locations.error) return res.status(400).json({ message: locations.error });
  const summary = await createAssignments(NoteAssignment, 'note', req.params.noteId, locations.rows, req.user._id, null);
  res.status(201).json({ summary });
}

export async function listCurriculumOptions(req, res) {
  if (!objectId(req.params.courseId)) return res.status(400).json({ message: 'Invalid course id' });
  const rows = await CourseCurriculum.find({ course: req.params.courseId, active: true })
    .populate({ path: 'subject', match: { active: true }, select: 'title slug order active' })
    .populate({ path: 'chapter', match: { active: true }, select: 'title slug order subject active' })
    .sort({ subjectOrder: 1, chapterOrder: 1, _id: 1 });
  const options = rows.filter((row) => row.subject && row.chapter && String(row.chapter.subject) === String(row.subject._id)).map((row) => ({
    curriculumId: row._id,
    subject: { id: row.subject._id, title: row.subject.title, order: row.subjectOrder },
    chapter: { id: row.chapter._id, title: row.chapter.title, order: row.chapterOrder }
  }));
  res.json({ options, total: options.length });
}
