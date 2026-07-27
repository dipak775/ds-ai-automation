import mongoose from 'mongoose';
import { Chapter } from '../models/Chapter.js';
import { CourseModule } from '../models/CourseModule.js';
import { Note } from '../models/Note.js';
import {
  serializeStudentChapter,
  serializeStudentCourseModule,
  serializeStudentNote
} from '../utils/studentPortalSerializers.js';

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

async function loadActiveModule(courseId, moduleId, res) {
  const module = await CourseModule.findOne({ _id: moduleId, course: courseId, active: true });
  if (!module) {
    res.status(404).json({ message: 'Module not found' });
    return null;
  }
  return module;
}

async function loadActiveChapter(courseId, moduleId, chapterId, res) {
  const chapter = await Chapter.findOne({
    _id: chapterId,
    course: courseId,
    module: moduleId,
    active: true
  });
  if (!chapter) {
    res.status(404).json({ message: 'Chapter not found' });
    return null;
  }
  return chapter;
}

export async function listCourseModules(req, res) {
  const { courseId } = req.params;
  if (!validateIds(res, { courseId })) return;

  const modules = await CourseModule.find({ course: courseId, active: true }).sort({ order: 1, title: 1 });
  res.json({ modules: modules.map(serializeStudentCourseModule) });
}

export async function listModuleChapters(req, res) {
  const { courseId, moduleId } = req.params;
  if (!validateIds(res, { courseId, moduleId })) return;

  const module = await loadActiveModule(courseId, moduleId, res);
  if (!module) return;

  const chapters = await Chapter.find({ course: courseId, module: module._id, active: true }).sort({ order: 1, title: 1 });
  res.json({ chapters: chapters.map(serializeStudentChapter) });
}

export async function listChapterNotes(req, res) {
  const { courseId, moduleId, chapterId } = req.params;
  if (!validateIds(res, { courseId, moduleId, chapterId })) return;

  const module = await loadActiveModule(courseId, moduleId, res);
  if (!module) return;
  const chapter = await loadActiveChapter(courseId, module._id, chapterId, res);
  if (!chapter) return;

  const notes = await Note.find({
    course: courseId,
    module: module._id,
    chapter: chapter._id,
    published: true
  }).sort({ order: 1, title: 1 });

  res.json({ notes: notes.map((note) => serializeStudentNote(note, { includeContent: false })) });
}

export async function getNote(req, res) {
  const { courseId, moduleId, chapterId, noteId } = req.params;
  if (!validateIds(res, { courseId, moduleId, chapterId, noteId })) return;

  const module = await loadActiveModule(courseId, moduleId, res);
  if (!module) return;
  const chapter = await loadActiveChapter(courseId, module._id, chapterId, res);
  if (!chapter) return;

  const note = await Note.findOne({
    _id: noteId,
    course: courseId,
    module: module._id,
    chapter: chapter._id,
    published: true
  });

  if (!note) return res.status(404).json({ message: 'Note not found' });
  res.json({ note: serializeStudentNote(note) });
}
