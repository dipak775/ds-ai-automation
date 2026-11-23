import { Chapter } from '../models/Chapter.js';
import { Course } from '../models/Course.js';
import { CourseCurriculum } from '../models/CourseCurriculum.js';
import { CourseModule } from '../models/CourseModule.js';
import { ExamChapterMapping } from '../models/ExamChapterMapping.js';
import { LearningChapter } from '../models/LearningChapter.js';
import { LearningSubject } from '../models/LearningSubject.js';
import { Question } from '../models/Question.js';

const id = (value) => value?._id?.toString?.() || value?.toString?.() || '';

async function validateMapping(mapping, { requireQuestions = false } = {}) {
  if (!mapping) return null;
  const [module, legacyChapter] = await Promise.all([
    CourseModule.findOne({ _id: mapping.module, course: mapping.course, active: true }).select('title course active'),
    Chapter.findOne({
      _id: mapping.legacyChapter,
      course: mapping.course,
      module: mapping.module,
      active: true
    }).select('title course module active')
  ]);
  if (!module || !legacyChapter) return null;
  if (requireQuestions) {
    const hasQuestions = await Question.exists({
      course: mapping.course,
      module: module._id,
      chapter: legacyChapter._id,
      active: true
    });
    if (!hasQuestions) return null;
  }
  return { mapping, module, legacyChapter };
}

async function validateCanonicalHierarchy({ courseId, subjectId, learningChapterId }) {
  const [course, subject, learningChapter, curriculum] = await Promise.all([
    Course.findOne({ _id: courseId, active: { $ne: false }, status: 'Active' }).select('_id'),
    LearningSubject.findOne({ _id: subjectId, active: true }).select('_id'),
    LearningChapter.findOne({ _id: learningChapterId, active: true }).select('_id subject'),
    CourseCurriculum.findOne({
      course: courseId,
      subject: subjectId,
      chapter: learningChapterId,
      active: true
    }).select('_id')
  ]);
  return Boolean(course && subject && learningChapter && curriculum &&
    id(learningChapter.subject) === id(subject._id));
}

export async function resolveCanonicalExamMapping({
  courseId,
  subjectId,
  learningChapterId,
  requireQuestions = false,
  requireActiveCanonicalHierarchy = false
}) {
  if (requireActiveCanonicalHierarchy &&
      !await validateCanonicalHierarchy({ courseId, subjectId, learningChapterId })) return null;
  const mapping = await ExamChapterMapping.findOne({
    course: courseId,
    subject: subjectId,
    learningChapter: learningChapterId,
    active: true
  });
  return validateMapping(mapping, { requireQuestions });
}

export async function resolveLegacyExamMapping({ courseId, moduleId, legacyChapterId }) {
  const mappings = await ExamChapterMapping.find({
    course: courseId,
    module: moduleId,
    legacyChapter: legacyChapterId,
    active: true
  }).limit(2).populate('subject', 'title slug').populate('learningChapter', 'title slug subject');
  if (mappings.length !== 1) return null;
  const [mapping] = mappings;
  const resolved = await validateMapping(mapping);
  if (!resolved || !mapping.subject || !mapping.learningChapter) return null;
  if (id(mapping.learningChapter.subject) !== id(mapping.subject._id)) return null;
  return resolved;
}
