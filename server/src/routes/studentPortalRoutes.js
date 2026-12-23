import express from 'express';
import {
  getStudentProfile,
  listMyCourses,
  loginStudent,
  changeStudentPassword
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
  getSharedCurriculumChapter,
  getSharedCurriculumCourse,
  listSharedCurriculumChapters,
  listSharedCurriculumCourses,
  listSharedCurriculumSubjects
} from '../controllers/studentSharedCurriculumController.js';
import { studentAuth } from '../middleware/studentAuth.js';
import { requireNotesAccess } from '../middleware/studentAccess.js';
import { rateLimit } from '../middleware/rateLimiter.js';
import { askTutor } from '../controllers/studentTutorController.js';
import { getMyInsights } from '../controllers/studentInsightsController.js';
import {
  getAssignedNote,
  getAssignedQuestion,
  getCourseChapterContent
} from '../controllers/courseContentStudentController.js';

const router = express.Router();

const studentKey = (req) => String(req.student?._id || 'anon');
// The tutor can cost money, so limit per student: a short burst limit and a daily cap.
const tutorBurstLimit = rateLimit({ name: 'tutor-burst', windowMs: 60 * 1000, max: 6, keyFn: studentKey, message: 'Please wait a minute before asking more questions.' });
const tutorDailyLimit = rateLimit({ name: 'tutor-day', windowMs: 24 * 60 * 60 * 1000, max: 60, keyFn: studentKey, message: 'You have reached today\'s question limit. Please try again tomorrow.' });

router.post('/auth/login', loginStudent);
router.post('/auth/change-password', studentAuth, rateLimit({ name: 'student-pwchange', windowMs: 60 * 60 * 1000, max: 20, keyFn: studentKey, message: 'Too many password change requests. Please try again later.' }), changeStudentPassword);
router.get('/profile', studentAuth, getStudentProfile);
router.get('/insights', studentAuth, getMyInsights);
router.post('/tutor/courses/:courseId/ask', studentAuth, tutorBurstLimit, tutorDailyLimit, requireNotesAccess('courseId'), askTutor);
router.get('/courses', studentAuth, listMyCourses);
router.get('/shared-curriculum/courses', studentAuth, listSharedCurriculumCourses);
router.get('/shared-curriculum/courses/:courseId', studentAuth, getSharedCurriculumCourse);
router.get('/shared-curriculum/courses/:courseId/subjects', studentAuth, listSharedCurriculumSubjects);
router.get('/shared-curriculum/courses/:courseId/subjects/:subjectId/chapters', studentAuth, listSharedCurriculumChapters);
router.get('/shared-curriculum/chapters/:chapterId', studentAuth, getSharedCurriculumChapter);
const exactLocationRequired = (req, res) => res.status(410).json({
  message: 'This chapter-only content route is retired. Use the exact Course–Subject–Chapter learning route.'
});
router.get('/shared-curriculum/chapters/:chapterId/notes', studentAuth, exactLocationRequired);
router.get('/shared-curriculum/notes/:noteId', studentAuth, exactLocationRequired);
router.get('/shared-curriculum/chapters/:chapterId/questions', studentAuth, exactLocationRequired);
router.get('/shared-curriculum/questions/:questionId', studentAuth, exactLocationRequired);
router.get('/learning/courses/:courseId/subjects/:subjectId/chapters/:chapterId/content', studentAuth, getCourseChapterContent);
router.get('/learning/courses/:courseId/subjects/:subjectId/chapters/:chapterId/notes/:noteId', studentAuth, getAssignedNote);
router.get('/learning/courses/:courseId/subjects/:subjectId/chapters/:chapterId/questions/:questionId', studentAuth, getAssignedQuestion);
const legacyLearningGone = (req, res) => res.status(410).json({
  message: 'This legacy Module-based learning route is deprecated and no longer delivers content. Use the Course–Subject–Chapter learning API.'
});
router.get('/courses/:courseId/modules', studentAuth, legacyLearningGone);
router.get('/courses/:courseId/modules/:moduleId/chapters', studentAuth, legacyLearningGone);
router.get('/courses/:courseId/modules/:moduleId/chapters/:chapterId/notes', studentAuth, legacyLearningGone);
router.get('/courses/:courseId/modules/:moduleId/chapters/:chapterId/notes/:noteId', studentAuth, legacyLearningGone);
router.post('/exams/start', studentAuth, startExam);
router.post('/exams/:attemptId/submit', studentAuth, submitExam);
router.get('/exams/:attemptId/status', studentAuth, getAttemptStatus);
router.get('/exams/:attemptId/questions', studentAuth, getAttemptQuestions);
router.get('/results', studentAuth, listMyResults);
router.get('/results/:resultId', studentAuth, getMyResult);

export default router;
