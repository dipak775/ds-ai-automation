import mongoose from 'mongoose';
import { Chapter } from '../models/Chapter.js';
import { Course } from '../models/Course.js';
import { CourseCurriculum } from '../models/CourseCurriculum.js';
import { CourseModule } from '../models/CourseModule.js';
import { ExamChapterMapping } from '../models/ExamChapterMapping.js';
import { LearningChapter } from '../models/LearningChapter.js';
import { LearningSubject } from '../models/LearningSubject.js';
import { Question } from '../models/Question.js';

const validId = (value) => mongoose.Types.ObjectId.isValid(value);
const id = (value) => value?._id?.toString?.() || value?.toString?.() || '';
const escapeRegex = (value) => String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function minimal(value) {
  if (!value || typeof value !== 'object') return { id: id(value), title: '' };
  return { id: id(value._id), title: value.title || value.name || '' };
}

async function serialize(mapping) {
  const populated = await ExamChapterMapping.findById(mapping._id || mapping)
    .populate('course', 'title name active status')
    .populate('subject', 'title slug active')
    .populate('learningChapter', 'title slug active subject')
    .populate('module', 'title active course')
    .populate('legacyChapter', 'title active course module');
  if (!populated) return null;
  const activeQuestionCount = await Question.countDocuments({
    course: populated.course?._id,
    module: populated.module?._id,
    chapter: populated.legacyChapter?._id,
    active: true
  });
  return {
    id: id(populated._id),
    course: minimal(populated.course),
    subject: minimal(populated.subject),
    learningChapter: minimal(populated.learningChapter),
    module: minimal(populated.module),
    legacyChapter: minimal(populated.legacyChapter),
    active: Boolean(populated.active),
    activeQuestionCount,
    examAvailable: Boolean(populated.active && activeQuestionCount > 0),
    createdAt: populated.createdAt,
    updatedAt: populated.updatedAt
  };
}

async function validateLocation(payload, { excludeId } = {}) {
  const keys = ['courseId', 'subjectId', 'learningChapterId', 'moduleId', 'legacyChapterId'];
  for (const key of keys) if (!validId(payload[key])) return { status: 400, message: `Invalid ${key}` };

  const [course, curriculum, learningChapter, module, legacyChapter] = await Promise.all([
    Course.findById(payload.courseId).select('title active status'),
    CourseCurriculum.findOne({
      course: payload.courseId,
      subject: payload.subjectId,
      chapter: payload.learningChapterId,
      active: true
    }),
    LearningChapter.findById(payload.learningChapterId).select('subject title active'),
    CourseModule.findOne({ _id: payload.moduleId, course: payload.courseId, active: true }).select('course title active'),
    Chapter.findOne({
      _id: payload.legacyChapterId,
      course: payload.courseId,
      module: payload.moduleId,
      active: true
    }).select('course module title active')
  ]);
  if (!course || course.active === false || course.status !== 'Active') return { status: 400, message: 'Selected Course is not active' };
  if (!curriculum || !learningChapter || learningChapter.active === false || id(learningChapter.subject) !== id(payload.subjectId)) {
    return { status: 400, message: 'Canonical Subject and Learning Chapter must be an active CourseCurriculum location' };
  }
  if (!module) return { status: 400, message: 'Course Module must belong to the selected Course and be active' };
  if (!legacyChapter) return { status: 400, message: 'Legacy Chapter must belong to the selected Course and Module and be active' };

  const activeQuestionCount = await Question.countDocuments({
    course: payload.courseId,
    module: payload.moduleId,
    chapter: payload.legacyChapterId,
    active: true
  });
  if (payload.active && activeQuestionCount < 1) {
    return { status: 400, message: 'An active mapping requires at least one active legacy Question in the selected Chapter' };
  }

  if (payload.active) {
    const exclude = excludeId ? { _id: { $ne: excludeId } } : {};
    const [canonicalConflict, legacyConflict] = await Promise.all([
      ExamChapterMapping.exists({
        ...exclude,
        course: payload.courseId,
        subject: payload.subjectId,
        learningChapter: payload.learningChapterId,
        active: true
      }),
      ExamChapterMapping.exists({
        ...exclude,
        course: payload.courseId,
        module: payload.moduleId,
        legacyChapter: payload.legacyChapterId,
        active: true
      })
    ]);
    if (canonicalConflict) return { status: 409, message: 'This canonical Course–Subject–Chapter already has an active exam mapping' };
    if (legacyConflict) return { status: 409, message: 'This legacy Course–Module–Chapter already has an active canonical mapping' };
  }
  return { activeQuestionCount };
}

function payloadFrom(body, current = {}) {
  return {
    courseId: body.courseId ?? id(current.course),
    subjectId: body.subjectId ?? id(current.subject),
    learningChapterId: body.learningChapterId ?? id(current.learningChapter),
    moduleId: body.moduleId ?? id(current.module),
    legacyChapterId: body.legacyChapterId ?? id(current.legacyChapter),
    active: body.active === undefined ? current.active !== false : body.active === true
  };
}

export async function listExamMappings(req, res) {
  const page = Math.max(Number(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 100);
  const filter = {};
  if (req.query.courseId) {
    if (!validId(req.query.courseId)) return res.status(400).json({ message: 'Invalid courseId' });
    filter.course = req.query.courseId;
  }
  if (req.query.active === 'true' || req.query.active === 'false') filter.active = req.query.active === 'true';
  if (req.query.search) {
    const regex = new RegExp(escapeRegex(String(req.query.search).slice(0, 120)), 'i');
    const [courses, subjects, learningChapters, modules, legacyChapters] = await Promise.all([
      Course.find({ $or: [{ title: regex }, { name: regex }] }).select('_id'),
      LearningSubject.find({ title: regex }).select('_id'),
      LearningChapter.find({ title: regex }).select('_id'),
      CourseModule.find({ title: regex }).select('_id'),
      Chapter.find({ title: regex }).select('_id')
    ]);
    filter.$or = [
      { course: { $in: courses } }, { subject: { $in: subjects } },
      { learningChapter: { $in: learningChapters } }, { module: { $in: modules } },
      { legacyChapter: { $in: legacyChapters } }
    ];
  }
  const [rows, total] = await Promise.all([
    ExamChapterMapping.find(filter).sort({ updatedAt: -1, _id: 1 }).skip((page - 1) * limit).limit(limit),
    ExamChapterMapping.countDocuments(filter)
  ]);
  res.json({
    mappings: await Promise.all(rows.map(serialize)),
    pagination: { page, limit, total, totalPages: Math.max(Math.ceil(total / limit), 1) }
  });
}

export async function getExamMapping(req, res) {
  if (!validId(req.params.mappingId)) return res.status(400).json({ message: 'Invalid mappingId' });
  const mapping = await serialize(req.params.mappingId);
  if (!mapping) return res.status(404).json({ message: 'Exam mapping not found' });
  res.json({ mapping });
}

export async function createExamMapping(req, res) {
  const payload = payloadFrom(req.body || {}, { active: true });
  const validation = await validateLocation(payload);
  if (validation.status) return res.status(validation.status).json({ message: validation.message });
  try {
    const mapping = await ExamChapterMapping.create({
      course: payload.courseId,
      subject: payload.subjectId,
      learningChapter: payload.learningChapterId,
      module: payload.moduleId,
      legacyChapter: payload.legacyChapterId,
      active: payload.active,
      mappedBy: req.user._id
    });
    res.status(201).json({ mapping: await serialize(mapping) });
  } catch (error) {
    if (error?.code === 11000) return res.status(409).json({ message: 'An active canonical or legacy exam mapping already exists' });
    throw error;
  }
}

export async function updateExamMapping(req, res) {
  if (!validId(req.params.mappingId)) return res.status(400).json({ message: 'Invalid mappingId' });
  const mapping = await ExamChapterMapping.findById(req.params.mappingId);
  if (!mapping) return res.status(404).json({ message: 'Exam mapping not found' });
  const payload = payloadFrom(req.body || {}, mapping);
  const validation = await validateLocation(payload, { excludeId: mapping._id });
  if (validation.status) return res.status(validation.status).json({ message: validation.message });
  mapping.set({
    course: payload.courseId,
    subject: payload.subjectId,
    learningChapter: payload.learningChapterId,
    module: payload.moduleId,
    legacyChapter: payload.legacyChapterId,
    active: payload.active,
    mappedBy: req.user._id
  });
  try {
    await mapping.save();
    res.json({ mapping: await serialize(mapping) });
  } catch (error) {
    if (error?.code === 11000) return res.status(409).json({ message: 'An active canonical or legacy exam mapping already exists' });
    throw error;
  }
}

export async function deactivateExamMapping(req, res) {
  if (!validId(req.params.mappingId)) return res.status(400).json({ message: 'Invalid mappingId' });
  const mapping = await ExamChapterMapping.findByIdAndUpdate(
    req.params.mappingId,
    { $set: { active: false, mappedBy: req.user._id } },
    { new: true }
  );
  if (!mapping) return res.status(404).json({ message: 'Exam mapping not found' });
  res.json({ mapping: await serialize(mapping), message: 'Exam mapping deactivated' });
}

export async function listActiveLegacyModules(req, res) {
  if (!validId(req.params.courseId)) return res.status(400).json({ message: 'Invalid courseId' });
  const modules = await CourseModule.find({ course: req.params.courseId, active: true }).sort({ order: 1, title: 1 });
  res.json({ modules: modules.map(minimal) });
}

export async function listActiveLegacyChapters(req, res) {
  const { courseId, moduleId } = req.params;
  if (!validId(courseId) || !validId(moduleId)) return res.status(400).json({ message: 'Invalid Course or Module id' });
  const module = await CourseModule.exists({ _id: moduleId, course: courseId, active: true });
  if (!module) return res.status(400).json({ message: 'Module does not belong to the selected Course' });
  const chapters = await Chapter.find({ course: courseId, module: moduleId, active: true }).sort({ order: 1, title: 1 });
  res.json({ chapters: chapters.map(minimal) });
}

export async function getActiveLegacyQuestionCount(req, res) {
  const { courseId, moduleId, chapterId } = req.params;
  if (![courseId, moduleId, chapterId].every(validId)) return res.status(400).json({ message: 'Invalid legacy location' });
  const chapter = await Chapter.exists({ _id: chapterId, course: courseId, module: moduleId, active: true });
  if (!chapter) return res.status(400).json({ message: 'Chapter does not belong to the selected Course and Module' });
  const activeQuestionCount = await Question.countDocuments({ course: courseId, module: moduleId, chapter: chapterId, active: true });
  res.json({ activeQuestionCount });
}
