import express from 'express';
import { getStudentReport, listAtRisk, listTutorGaps } from '../controllers/reportController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

router.use(protect);
router.get('/at-risk', listAtRisk);
router.get('/tutor-gaps', listTutorGaps);
router.get('/students/:id', getStudentReport);

export default router;
