import express from 'express';
import {
  getReminderConfig,
  listFeeReminders,
  logManualReminder,
  sendFeeReminders
} from '../controllers/reminderController.js';
import { protect } from '../middleware/auth.js';
import { rateLimit } from '../middleware/rateLimiter.js';

const router = express.Router();

router.use(protect);
router.get('/config', getReminderConfig);
router.get('/fees', listFeeReminders);
router.post('/fees/log', logManualReminder);
// Each call can message many people and may cost money, so keep this tight (per admin).
router.post(
  '/fees/send',
  rateLimit({
    name: 'reminder-send',
    windowMs: 10 * 60 * 1000,
    max: 10,
    keyFn: (req) => String(req.user?._id || 'anon'),
    message: 'Too many reminder batches. Please wait a few minutes.'
  }),
  sendFeeReminders
);

export default router;
