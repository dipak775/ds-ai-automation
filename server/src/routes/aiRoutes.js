import express from 'express';
import { generateFollowUp, generateReply } from '../controllers/aiController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

router.use(protect);
router.post('/reply', generateReply);
router.post('/follow-up', generateFollowUp);

export default router;
