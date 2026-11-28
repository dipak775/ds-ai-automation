import express from 'express';
import { login, logout, whoami } from '../controllers/authController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

router.post('/login', login);
router.post('/logout', protect, logout);
router.get('/whoami', protect, whoami);

export default router;
