import express from 'express';
import mongoose from 'mongoose';
import { LearningChapter } from '../models/LearningChapter.js';
import {
  archiveChapter,
  archiveModule,
  archiveNote,
  archiveQuestion,
  createChapter,
  createModule,
  createNote,
  createQuestion,
  getQuestionForAdmin,
  listChaptersForAdmin,
  listModulesForAdmin,
  listNotesForAdmin,
  listQuestionsForAdmin,
  updateChapter,
  updateModule,
  updateNote,
  updateQuestion
} from '../controllers/learningAdminController.js';
import {
  archiveCourseCurriculumForAdmin,
  archiveSharedNote,
  archiveSharedQuestion,
  archiveLearningChapter,
  archiveLearningSubject,
  createCourseCurriculumForAdmin,
  createSharedNote,
  createSharedQuestion,
  createLearningChapter,
  createLearningSubject,
  getCourseCurriculumForAdmin,
  getSharedNote,
  getSharedQuestion,
  getLearningChapter,
  getLearningSubject,
  listCourseCurriculumForAdmin,
  listSharedNotesForChapter,
  listSharedQuestionsForChapter,
  listLearningChaptersForSubject,
  listLearningSubjects,
  updateCourseCurriculumForAdmin,
  updateSharedNote,
  updateSharedQuestion,
  updateLearningChapter,
  updateLearningSubject
} from '../controllers/sharedCurriculumAdminController.js';
import { protect } from '../middleware/auth.js';
import {
  createCentralNote,
  createCentralQuestion,
  createNoteAssignments,
  createQuestionAssignments,
  getCentralNote,
  getCentralQuestion,
  listCurriculumOptions,
  listCentralNotes,
  listCentralQuestions,
  listNoteAssignments,
  listQuestionAssignments,
  removeNoteAssignment,
  removeQuestionAssignment,
  updateCentralNote,
  updateCentralQuestion,
  updateNoteAssignment,
  updateQuestionAssignment
} from '../controllers/contentAssignmentAdminController.js';
import {
  createExamMapping,
  deactivateExamMapping,
  getActiveLegacyQuestionCount,
  getExamMapping,
  listActiveLegacyChapters,
  listActiveLegacyModules,
  listExamMappings,
  updateExamMapping
} from '../controllers/examMappingAdminController.js';

const router = express.Router();

router.use(protect);

// Course-based central content bank. Existing chapter-scoped endpoints below
// remain available as a backward-compatible adapter.
router.get('/content-bank/questions', listCentralQuestions);
router.post('/content-bank/questions', createCentralQuestion);
router.get('/content-bank/questions/:questionId', getCentralQuestion);
router.patch('/content-bank/questions/:questionId', updateCentralQuestion);
router.get('/content-bank/questions/:questionId/assignments', listQuestionAssignments);
router.post('/content-bank/questions/:questionId/assignments', createQuestionAssignments);
router.patch('/content-bank/question-assignments/:assignmentId', updateQuestionAssignment);
router.delete('/content-bank/question-assignments/:assignmentId', removeQuestionAssignment);
router.get('/content-bank/notes', listCentralNotes);
router.post('/content-bank/notes', createCentralNote);
router.get('/content-bank/notes/:noteId', getCentralNote);
router.patch('/content-bank/notes/:noteId', updateCentralNote);
router.get('/content-bank/notes/:noteId/assignments', listNoteAssignments);
router.post('/content-bank/notes/:noteId/assignments', createNoteAssignments);
router.patch('/content-bank/note-assignments/:assignmentId', updateNoteAssignment);
router.delete('/content-bank/note-assignments/:assignmentId', removeNoteAssignment);
router.get('/content-bank/courses/:courseId/curriculum-options', listCurriculumOptions);
router.get('/exam-mappings', listExamMappings);
router.post('/exam-mappings', createExamMapping);
router.get('/exam-mappings/options/courses/:courseId/modules', listActiveLegacyModules);
router.get('/exam-mappings/options/courses/:courseId/modules/:moduleId/chapters', listActiveLegacyChapters);
router.get('/exam-mappings/options/courses/:courseId/modules/:moduleId/chapters/:chapterId/question-count', getActiveLegacyQuestionCount);
router.get('/exam-mappings/:mappingId', getExamMapping);
router.patch('/exam-mappings/:mappingId', updateExamMapping);
router.delete('/exam-mappings/:mappingId', deactivateExamMapping);

async function updateSharedChapterOrLegacyChapter(req, res, next) {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.chapterId)) return next();
    const sharedChapterExists = await LearningChapter.exists({ _id: req.params.chapterId });
    if (sharedChapterExists) return updateLearningChapter(req, res);
    return next();
  } catch (error) {
    return next(error);
  }
}

router.get('/subjects', listLearningSubjects);
router.post('/subjects', createLearningSubject);
router.get('/subjects/:subjectId/chapters', listLearningChaptersForSubject);
router.post('/subjects/:subjectId/chapters', createLearningChapter);
router.get('/subjects/:subjectId', getLearningSubject);
router.patch('/subjects/:subjectId', updateLearningSubject);
router.delete('/subjects/:subjectId', archiveLearningSubject);

router.get('/shared-notes/:noteId', getSharedNote);
router.patch('/shared-notes/:noteId', updateSharedNote);
router.delete('/shared-notes/:noteId', archiveSharedNote);

router.get('/shared-questions/:questionId', getSharedQuestion);
router.patch('/shared-questions/:questionId', updateSharedQuestion);
router.delete('/shared-questions/:questionId', archiveSharedQuestion);

router.get('/courses/:courseId/curriculum', listCourseCurriculumForAdmin);
router.post('/courses/:courseId/curriculum', createCourseCurriculumForAdmin);
router.get('/course-curricula/:curriculumId', getCourseCurriculumForAdmin);
router.patch('/course-curricula/:curriculumId', updateCourseCurriculumForAdmin);
router.delete('/course-curricula/:curriculumId', archiveCourseCurriculumForAdmin);

router.get('/chapters/:chapterId/notes', listSharedNotesForChapter);
router.post('/chapters/:chapterId/notes', createSharedNote);
router.get('/chapters/:chapterId/questions', listSharedQuestionsForChapter);
router.post('/chapters/:chapterId/questions', createSharedQuestion);
router.get('/chapters/:chapterId', getLearningChapter);
router.patch('/chapters/:chapterId', updateSharedChapterOrLegacyChapter);
router.delete('/chapters/:chapterId', archiveLearningChapter);

router.get('/modules', listModulesForAdmin);
router.post('/modules', createModule);
router.patch('/modules/:moduleId', updateModule);
router.patch('/modules/:moduleId/archive', archiveModule);

router.get('/chapters', listChaptersForAdmin);
router.post('/chapters', createChapter);
router.patch('/chapters/:chapterId', updateChapter);
router.patch('/chapters/:chapterId/archive', archiveChapter);

router.get('/notes', listNotesForAdmin);
router.post('/notes', createNote);
router.patch('/notes/:noteId', updateNote);
router.patch('/notes/:noteId/archive', archiveNote);

router.get('/questions', listQuestionsForAdmin);
router.post('/questions', createQuestion);
router.get('/questions/:questionId', getQuestionForAdmin);
router.patch('/questions/:questionId', updateQuestion);
router.patch('/questions/:questionId/archive', archiveQuestion);

export default router;
