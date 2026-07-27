import mongoose from 'mongoose';
import { Chapter } from '../models/Chapter.js';
import { Course } from '../models/Course.js';
import { CourseModule } from '../models/CourseModule.js';
import { Note } from '../models/Note.js';
import { Question } from '../models/Question.js';
import {
  serializeAdminChapter,
  serializeAdminCourseModule,
  serializeAdminNote,
  serializeAdminQuestion
} from '../utils/studentPortalSerializers.js';

const TITLE_LIMIT = 180;
const DESCRIPTION_LIMIT = 2000;
const NOTE_CONTENT_LIMIT = 50000;
const QUESTION_TEXT_LIMIT = 3000;
const EXPLANATION_LIMIT = 5000;
const MAX_OPTIONS = 6;
const MAX_QUESTION_LIST_LIMIT = 100;

function isObjectId(value) {
  return mongoose.Types.ObjectId.isValid(value);
}

function cleanString(value, maxLength) {
  return String(value || '').trim().slice(0, maxLength);
}

function cleanOrder(value) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.trunc(number) : 0;
}

function cleanPositiveNumber(value, fallback = 1, max = 100) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.max(1, Math.min(max, number));
}

function duplicateConflict(res, label) {
  return res.status(409).json({ message: `${label} already exists in this scope` });
}

function isDuplicateKey(error) {
  return error?.code === 11000;
}

async function loadCourse(courseId, res) {
  if (!isObjectId(courseId)) {
    res.status(400).json({ message: 'Invalid courseId' });
    return null;
  }

  const course = await Course.findById(courseId);
  if (!course) {
    res.status(404).json({ message: 'Course not found' });
    return null;
  }

  return course;
}

async function loadModuleInCourse(moduleId, courseId, res, { requireActive = false } = {}) {
  if (!isObjectId(moduleId)) {
    res.status(400).json({ message: 'Invalid moduleId' });
    return null;
  }

  const module = await CourseModule.findById(moduleId);
  if (!module) {
    res.status(404).json({ message: 'Module not found' });
    return null;
  }

  if (String(module.course) !== String(courseId)) {
    res.status(400).json({ message: 'Module does not belong to supplied course' });
    return null;
  }

  if (requireActive && module.active === false) {
    res.status(404).json({ message: 'Module not found' });
    return null;
  }

  return module;
}

async function loadChapterInChain(chapterId, courseId, moduleId, res, { requireActive = false } = {}) {
  if (!isObjectId(chapterId)) {
    res.status(400).json({ message: 'Invalid chapterId' });
    return null;
  }

  const chapter = await Chapter.findById(chapterId);
  if (!chapter) {
    res.status(404).json({ message: 'Chapter not found' });
    return null;
  }

  if (String(chapter.course) !== String(courseId) || String(chapter.module) !== String(moduleId)) {
    res.status(400).json({ message: 'Chapter does not belong to supplied course and module' });
    return null;
  }

  if (requireActive && chapter.active === false) {
    res.status(404).json({ message: 'Chapter not found' });
    return null;
  }

  return chapter;
}

async function moduleTitleExists(courseId, title, excludeId) {
  const query = {
    course: courseId,
    title: new RegExp(`^${title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i')
  };
  if (excludeId) query._id = { $ne: excludeId };
  return CourseModule.exists(query);
}

async function chapterTitleExists(moduleId, title, excludeId) {
  const query = {
    module: moduleId,
    title: new RegExp(`^${title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i')
  };
  if (excludeId) query._id = { $ne: excludeId };
  return Chapter.exists(query);
}

function cleanQuestionPayload(body, existingQuestion) {
  const payload = {};

  if ('questionText' in body) {
    payload.questionText = cleanString(body.questionText, QUESTION_TEXT_LIMIT);
    if (!payload.questionText) return { error: 'Question text is required' };
  }

  if ('options' in body) {
    if (!Array.isArray(body.options)) return { error: 'Options must be an array' };
    const options = body.options.map((option) => cleanString(option, 500));
    if (options.length < 2 || options.length > MAX_OPTIONS) return { error: 'Options must contain 2 to 6 values' };
    if (options.some((option) => !option)) return { error: 'Options must be non-empty' };
    if (new Set(options.map((option) => option.toLowerCase())).size !== options.length) {
      return { error: 'Options must be distinct' };
    }
    payload.options = options;
  }

  const nextOptions = payload.options || existingQuestion?.options || [];

  if ('correctOption' in body) {
    const correctOption = Number(body.correctOption);
    if (!Number.isInteger(correctOption) || correctOption < 0 || correctOption >= nextOptions.length) {
      return { error: 'correctOption must reference an existing option' };
    }
    payload.correctOption = correctOption;
  } else if (payload.options && existingQuestion?.correctOption >= payload.options.length) {
    return { error: 'correctOption must be supplied when changed options remove the current answer' };
  }

  if ('explanation' in body) payload.explanation = cleanString(body.explanation, EXPLANATION_LIMIT);
  if ('marks' in body) payload.marks = cleanPositiveNumber(body.marks);
  if ('active' in body) payload.active = Boolean(body.active);

  return { payload };
}

export async function createModule(req, res) {
  try {
    const course = await loadCourse(req.body?.courseId, res);
    if (!course) return;

    const title = cleanString(req.body?.title, TITLE_LIMIT);
    if (!title) return res.status(400).json({ message: 'Title is required' });
    if (await moduleTitleExists(course._id, title)) return duplicateConflict(res, 'Module title');

    const module = await CourseModule.create({
      course: course._id,
      title,
      description: cleanString(req.body?.description, DESCRIPTION_LIMIT),
      order: req.body?.order === undefined ? 0 : cleanOrder(req.body.order),
      active: req.body?.active === undefined ? true : Boolean(req.body.active)
    });

    const populated = await CourseModule.findById(module._id).populate('course', 'title name duration category status active');
    res.status(201).json({ module: serializeAdminCourseModule(populated) });
  } catch (error) {
    if (isDuplicateKey(error)) return duplicateConflict(res, 'Module title');
    res.status(500).json({ message: 'Unable to create module' });
  }
}

export async function updateModule(req, res) {
  try {
    if (!isObjectId(req.params.moduleId)) return res.status(400).json({ message: 'Invalid module id' });

    const module = await CourseModule.findById(req.params.moduleId);
    if (!module) return res.status(404).json({ message: 'Module not found' });

    if ('title' in req.body) {
      const title = cleanString(req.body.title, TITLE_LIMIT);
      if (!title) return res.status(400).json({ message: 'Title is required' });
      if (await moduleTitleExists(module.course, title, module._id)) return duplicateConflict(res, 'Module title');
      module.title = title;
    }
    if ('description' in req.body) module.description = cleanString(req.body.description, DESCRIPTION_LIMIT);
    if ('order' in req.body) module.order = cleanOrder(req.body.order);
    if ('active' in req.body) module.active = Boolean(req.body.active);

    await module.save();
    const populated = await CourseModule.findById(module._id).populate('course', 'title name duration category status active');
    res.json({ module: serializeAdminCourseModule(populated) });
  } catch (error) {
    if (isDuplicateKey(error)) return duplicateConflict(res, 'Module title');
    res.status(500).json({ message: 'Unable to update module' });
  }
}

export async function listModulesForAdmin(req, res) {
  const filter = {};
  if (req.query.courseId) {
    if (!isObjectId(req.query.courseId)) return res.status(400).json({ message: 'Invalid courseId' });
    filter.course = req.query.courseId;
  }

  const modules = await CourseModule.find(filter)
    .populate('course', 'title name duration category status active')
    .sort({ order: 1, title: 1 });

  res.json({ modules: modules.map(serializeAdminCourseModule) });
}

export async function archiveModule(req, res) {
  if (!isObjectId(req.params.moduleId)) return res.status(400).json({ message: 'Invalid module id' });

  const module = await CourseModule.findById(req.params.moduleId);
  if (!module) return res.status(404).json({ message: 'Module not found' });

  module.active = false;
  await module.save();
  const populated = await CourseModule.findById(module._id).populate('course', 'title name duration category status active');
  res.json({ module: serializeAdminCourseModule(populated) });
}

export async function createChapter(req, res) {
  try {
    const course = await loadCourse(req.body?.courseId, res);
    if (!course) return;
    const module = await loadModuleInCourse(req.body?.moduleId, course._id, res);
    if (!module) return;

    const title = cleanString(req.body?.title, TITLE_LIMIT);
    if (!title) return res.status(400).json({ message: 'Title is required' });
    if (await chapterTitleExists(module._id, title)) return duplicateConflict(res, 'Chapter title');

    const chapter = await Chapter.create({
      course: course._id,
      module: module._id,
      title,
      description: cleanString(req.body?.description, DESCRIPTION_LIMIT),
      order: req.body?.order === undefined ? 0 : cleanOrder(req.body.order),
      active: req.body?.active === undefined ? true : Boolean(req.body.active)
    });

    const populated = await Chapter.findById(chapter._id)
      .populate('course', 'title name duration category status active')
      .populate('module', 'title active');
    res.status(201).json({ chapter: serializeAdminChapter(populated) });
  } catch (error) {
    if (isDuplicateKey(error)) return duplicateConflict(res, 'Chapter title');
    res.status(500).json({ message: 'Unable to create chapter' });
  }
}

export async function updateChapter(req, res) {
  try {
    if (!isObjectId(req.params.chapterId)) return res.status(400).json({ message: 'Invalid chapter id' });

    const chapter = await Chapter.findById(req.params.chapterId);
    if (!chapter) return res.status(404).json({ message: 'Chapter not found' });

    if ('title' in req.body) {
      const title = cleanString(req.body.title, TITLE_LIMIT);
      if (!title) return res.status(400).json({ message: 'Title is required' });
      if (await chapterTitleExists(chapter.module, title, chapter._id)) return duplicateConflict(res, 'Chapter title');
      chapter.title = title;
    }
    if ('description' in req.body) chapter.description = cleanString(req.body.description, DESCRIPTION_LIMIT);
    if ('order' in req.body) chapter.order = cleanOrder(req.body.order);
    if ('active' in req.body) chapter.active = Boolean(req.body.active);

    await chapter.save();
    const populated = await Chapter.findById(chapter._id)
      .populate('course', 'title name duration category status active')
      .populate('module', 'title active');
    res.json({ chapter: serializeAdminChapter(populated) });
  } catch (error) {
    if (isDuplicateKey(error)) return duplicateConflict(res, 'Chapter title');
    res.status(500).json({ message: 'Unable to update chapter' });
  }
}

export async function listChaptersForAdmin(req, res) {
  const filter = {};
  if (req.query.courseId) {
    if (!isObjectId(req.query.courseId)) return res.status(400).json({ message: 'Invalid courseId' });
    filter.course = req.query.courseId;
  }
  if (req.query.moduleId) {
    if (!isObjectId(req.query.moduleId)) return res.status(400).json({ message: 'Invalid moduleId' });
    filter.module = req.query.moduleId;
  }
  if (filter.course && filter.module) {
    const module = await CourseModule.findById(filter.module);
    if (!module) return res.status(404).json({ message: 'Module not found' });
    if (String(module.course) !== String(filter.course)) {
      return res.status(400).json({ message: 'Module does not belong to supplied course' });
    }
  }

  const chapters = await Chapter.find(filter)
    .populate('course', 'title name duration category status active')
    .populate('module', 'title active')
    .sort({ order: 1, title: 1 });

  res.json({ chapters: chapters.map(serializeAdminChapter) });
}

export async function archiveChapter(req, res) {
  if (!isObjectId(req.params.chapterId)) return res.status(400).json({ message: 'Invalid chapter id' });

  const chapter = await Chapter.findById(req.params.chapterId);
  if (!chapter) return res.status(404).json({ message: 'Chapter not found' });

  chapter.active = false;
  await chapter.save();
  const populated = await Chapter.findById(chapter._id)
    .populate('course', 'title name duration category status active')
    .populate('module', 'title active');
  res.json({ chapter: serializeAdminChapter(populated) });
}

export async function createNote(req, res) {
  try {
    const course = await loadCourse(req.body?.courseId, res);
    if (!course) return;
    const module = await loadModuleInCourse(req.body?.moduleId, course._id, res);
    if (!module) return;
    const chapter = await loadChapterInChain(req.body?.chapterId, course._id, module._id, res);
    if (!chapter) return;

    const title = cleanString(req.body?.title, TITLE_LIMIT);
    const content = cleanString(req.body?.content, NOTE_CONTENT_LIMIT);
    if (!title || !content) return res.status(400).json({ message: 'Title and content are required' });

    const note = await Note.create({
      course: course._id,
      module: module._id,
      chapter: chapter._id,
      title,
      content,
      order: req.body?.order === undefined ? 0 : cleanOrder(req.body.order),
      published: req.body?.published === undefined ? false : Boolean(req.body.published)
    });

    const populated = await Note.findById(note._id)
      .populate('course', 'title name duration category status active')
      .populate('module', 'title active')
      .populate('chapter', 'title active');
    res.status(201).json({ note: serializeAdminNote(populated) });
  } catch (error) {
    res.status(500).json({ message: 'Unable to create note' });
  }
}

export async function updateNote(req, res) {
  if (!isObjectId(req.params.noteId)) return res.status(400).json({ message: 'Invalid note id' });

  const note = await Note.findById(req.params.noteId);
  if (!note) return res.status(404).json({ message: 'Note not found' });

  if ('title' in req.body) {
    const title = cleanString(req.body.title, TITLE_LIMIT);
    if (!title) return res.status(400).json({ message: 'Title is required' });
    note.title = title;
  }
  if ('content' in req.body) {
    const content = cleanString(req.body.content, NOTE_CONTENT_LIMIT);
    if (!content) return res.status(400).json({ message: 'Content is required' });
    note.content = content;
  }
  if ('order' in req.body) note.order = cleanOrder(req.body.order);
  if ('published' in req.body) note.published = Boolean(req.body.published);

  await note.save();
  const populated = await Note.findById(note._id)
    .populate('course', 'title name duration category status active')
    .populate('module', 'title active')
    .populate('chapter', 'title active');
  res.json({ note: serializeAdminNote(populated) });
}

export async function listNotesForAdmin(req, res) {
  const filter = {};
  if (req.query.courseId) {
    if (!isObjectId(req.query.courseId)) return res.status(400).json({ message: 'Invalid courseId' });
    filter.course = req.query.courseId;
  }
  if (req.query.moduleId) {
    if (!isObjectId(req.query.moduleId)) return res.status(400).json({ message: 'Invalid moduleId' });
    filter.module = req.query.moduleId;
  }
  if (req.query.chapterId) {
    if (!isObjectId(req.query.chapterId)) return res.status(400).json({ message: 'Invalid chapterId' });
    filter.chapter = req.query.chapterId;
  }
  if (filter.course && filter.module) {
    const module = await loadModuleInCourse(filter.module, filter.course, res);
    if (!module) return;
  }
  if (filter.course && filter.module && filter.chapter) {
    const chapter = await loadChapterInChain(filter.chapter, filter.course, filter.module, res);
    if (!chapter) return;
  } else if (filter.course && filter.chapter) {
    const chapter = await Chapter.findById(filter.chapter);
    if (!chapter) return res.status(404).json({ message: 'Chapter not found' });
    if (String(chapter.course) !== String(filter.course)) {
      return res.status(400).json({ message: 'Chapter does not belong to supplied course' });
    }
  } else if (filter.module && filter.chapter) {
    const chapter = await Chapter.findById(filter.chapter);
    if (!chapter) return res.status(404).json({ message: 'Chapter not found' });
    if (String(chapter.module) !== String(filter.module)) {
      return res.status(400).json({ message: 'Chapter does not belong to supplied module' });
    }
  }

  const notes = await Note.find(filter)
    .populate('course', 'title name duration category status active')
    .populate('module', 'title active')
    .populate('chapter', 'title active')
    .sort({ order: 1, title: 1 });

  res.json({ notes: notes.map(serializeAdminNote) });
}

export async function archiveNote(req, res) {
  if (!isObjectId(req.params.noteId)) return res.status(400).json({ message: 'Invalid note id' });

  const note = await Note.findById(req.params.noteId);
  if (!note) return res.status(404).json({ message: 'Note not found' });

  note.published = false;
  await note.save();
  const populated = await Note.findById(note._id)
    .populate('course', 'title name duration category status active')
    .populate('module', 'title active')
    .populate('chapter', 'title active');
  res.json({ note: serializeAdminNote(populated) });
}

export async function createQuestion(req, res) {
  try {
    const course = await loadCourse(req.body?.courseId, res);
    if (!course) return;
    const module = await loadModuleInCourse(req.body?.moduleId, course._id, res);
    if (!module) return;
    const chapter = await loadChapterInChain(req.body?.chapterId, course._id, module._id, res);
    if (!chapter) return;

    const { payload, error } = cleanQuestionPayload(req.body || {}, null);
    if (error) return res.status(400).json({ message: error });
    if (!payload.questionText || !payload.options || payload.correctOption === undefined) {
      return res.status(400).json({ message: 'questionText, options and correctOption are required' });
    }

    const question = await Question.create({
      course: course._id,
      module: module._id,
      chapter: chapter._id,
      ...payload,
      active: payload.active ?? true
    });

    const populated = await Question.findById(question._id)
      .select('+correctOption +explanation')
      .populate('course', 'title name duration category status active')
      .populate('module', 'title active')
      .populate('chapter', 'title active');

    res.status(201).json({ question: serializeAdminQuestion(populated) });
  } catch (error) {
    res.status(500).json({ message: 'Unable to create question' });
  }
}

export async function updateQuestion(req, res) {
  try {
    if (!isObjectId(req.params.questionId)) return res.status(400).json({ message: 'Invalid question id' });

    const question = await Question.findById(req.params.questionId).select('+correctOption +explanation');
    if (!question) return res.status(404).json({ message: 'Question not found' });

    const allowed = {};
    for (const field of ['questionText', 'options', 'correctOption', 'explanation', 'marks', 'active']) {
      if (field in req.body) allowed[field] = req.body[field];
    }

    const { payload, error } = cleanQuestionPayload(allowed, question);
    if (error) return res.status(400).json({ message: error });

    Object.assign(question, payload);
    await question.save();

    const populated = await Question.findById(question._id)
      .select('+correctOption +explanation')
      .populate('course', 'title name duration category status active')
      .populate('module', 'title active')
      .populate('chapter', 'title active');

    res.json({ question: serializeAdminQuestion(populated) });
  } catch (error) {
    res.status(500).json({ message: 'Unable to update question' });
  }
}

export async function listQuestionsForAdmin(req, res) {
  const filter = {};
  if (req.query.courseId) {
    if (!isObjectId(req.query.courseId)) return res.status(400).json({ message: 'Invalid courseId' });
    filter.course = req.query.courseId;
  }
  if (req.query.moduleId) {
    if (!isObjectId(req.query.moduleId)) return res.status(400).json({ message: 'Invalid moduleId' });
    filter.module = req.query.moduleId;
  }
  if (req.query.chapterId) {
    if (!isObjectId(req.query.chapterId)) return res.status(400).json({ message: 'Invalid chapterId' });
    filter.chapter = req.query.chapterId;
  }
  if (req.query.active !== undefined) {
    filter.active = String(req.query.active) === 'true';
  }

  if (filter.course && filter.module) {
    const module = await loadModuleInCourse(filter.module, filter.course, res);
    if (!module) return;
  }
  if (filter.course && filter.module && filter.chapter) {
    const chapter = await loadChapterInChain(filter.chapter, filter.course, filter.module, res);
    if (!chapter) return;
  } else if (filter.course && filter.chapter) {
    const chapter = await Chapter.findById(filter.chapter);
    if (!chapter) return res.status(404).json({ message: 'Chapter not found' });
    if (String(chapter.course) !== String(filter.course)) {
      return res.status(400).json({ message: 'Chapter does not belong to supplied course' });
    }
  } else if (filter.module && filter.chapter) {
    const chapter = await Chapter.findById(filter.chapter);
    if (!chapter) return res.status(404).json({ message: 'Chapter not found' });
    if (String(chapter.module) !== String(filter.module)) {
      return res.status(400).json({ message: 'Chapter does not belong to supplied module' });
    }
  }

  const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), MAX_QUESTION_LIST_LIMIT);
  const questions = await Question.find(filter)
    .select('+correctOption +explanation')
    .populate('course', 'title name duration category status active')
    .populate('module', 'title active')
    .populate('chapter', 'title active')
    .sort({ createdAt: -1 })
    .limit(limit);

  res.json({ questions: questions.map(serializeAdminQuestion) });
}

export async function getQuestionForAdmin(req, res) {
  if (!isObjectId(req.params.questionId)) return res.status(400).json({ message: 'Invalid question id' });

  const question = await Question.findById(req.params.questionId)
    .select('+correctOption +explanation')
    .populate('course', 'title name duration category status active')
    .populate('module', 'title active')
    .populate('chapter', 'title active');

  if (!question) return res.status(404).json({ message: 'Question not found' });
  res.json({ question: serializeAdminQuestion(question) });
}

export async function archiveQuestion(req, res) {
  if (!isObjectId(req.params.questionId)) return res.status(400).json({ message: 'Invalid question id' });

  const question = await Question.findById(req.params.questionId).select('+correctOption +explanation');
  if (!question) return res.status(404).json({ message: 'Question not found' });

  question.active = false;
  await question.save();

  const populated = await Question.findById(question._id)
    .select('+correctOption +explanation')
    .populate('course', 'title name duration category status active')
    .populate('module', 'title active')
    .populate('chapter', 'title active');

  res.json({ question: serializeAdminQuestion(populated) });
}
