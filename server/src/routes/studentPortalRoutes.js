import express from 'express';
import {
  getStudentProfile,
  listMyCourses,
  loginStudent
} from '../controllers/studentPortalController.js';
import {
  getAttemptQuestions,
  getAttemptStatus,
  getMyResult,
  listMyResults,
  startExam,
  submitExam
} from '../controllers/studentExamController.js';
import {
  getNote,
  listChapterNotes,
  listCourseModules,
  listModuleChapters
} from '../controllers/studentLearningController.js';
import {
  getSharedCurriculumChapter,
  getSharedCurriculumCourse,
  getSharedCurriculumNote,
  getSharedCurriculumQuestion,
  listSharedCurriculumChapters,
  listSharedCurriculumCourses,
  listSharedCurriculumNotes,
  listSharedCurriculumQuestions,
  listSharedCurriculumSubjects
} from '../controllers/studentSharedCurriculumController.js';
import { requireActiveEnrollment, requireNotesAccess } from '../middleware/studentAccess.js';
import { studentAuth } from '../middleware/studentAuth.js';

const router = express.Router();

router.post('/auth/login', loginStudent);
router.get('/profile', studentAuth, getStudentProfile);
router.get('/courses', studentAuth, listMyCourses);
router.get('/shared-curriculum/courses', studentAuth, listSharedCurriculumCourses);
router.get('/shared-curriculum/courses/:courseId', studentAuth, getSharedCurriculumCourse);
router.get('/shared-curriculum/courses/:courseId/subjects', studentAuth, listSharedCurriculumSubjects);
router.get('/shared-curriculum/courses/:courseId/subjects/:subjectId/chapters', studentAuth, listSharedCurriculumChapters);
router.get('/shared-curriculum/chapters/:chapterId', studentAuth, getSharedCurriculumChapter);
router.get('/shared-curriculum/chapters/:chapterId/notes', studentAuth, listSharedCurriculumNotes);
router.get('/shared-curriculum/notes/:noteId', studentAuth, getSharedCurriculumNote);
router.get('/shared-curriculum/chapters/:chapterId/questions', studentAuth, listSharedCurriculumQuestions);
router.get('/shared-curriculum/questions/:questionId', studentAuth, getSharedCurriculumQuestion);
router.get('/courses/:courseId/modules', studentAuth, requireActiveEnrollment('courseId'), listCourseModules);
router.get('/courses/:courseId/modules/:moduleId/chapters', studentAuth, requireActiveEnrollment('courseId'), listModuleChapters);
router.get('/courses/:courseId/modules/:moduleId/chapters/:chapterId/notes', studentAuth, requireNotesAccess('courseId'), listChapterNotes);
router.get('/courses/:courseId/modules/:moduleId/chapters/:chapterId/notes/:noteId', studentAuth, requireNotesAccess('courseId'), getNote);
router.post('/exams/start', studentAuth, startExam);
router.post('/exams/:attemptId/submit', studentAuth, submitExam);
router.get('/exams/:attemptId/status', studentAuth, getAttemptStatus);
router.get('/exams/:attemptId/questions', studentAuth, getAttemptQuestions);
router.get('/results', studentAuth, listMyResults);
router.get('/results/:resultId', studentAuth, getMyResult);

export default router;
