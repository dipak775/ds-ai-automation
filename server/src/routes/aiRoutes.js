import express from 'express';
import { generateFollowUp, generateReply } from '../controllers/aiController.js';
import { protect } from '../middleware/auth.js';
import { rateLimit } from '../middleware/rateLimiter.js';

const router = express.Router();

router.use(protect);
// Every call can cost money, so cap per admin (not per IP).
router.use(
  rateLimit({
    name: 'ai',
    windowMs: 60 * 1000,
    max: 20,
    keyFn: (req) => String(req.user?._id || 'anon'),
    message: 'AI request limit reached. Please wait a minute.'
  })
);
router.post('/reply', generateReply);
router.post('/follow-up', generateFollowUp);

export default router;
