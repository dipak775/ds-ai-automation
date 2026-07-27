import express from 'express';
import { getResultForAdmin, listResultsForAdmin } from '../controllers/resultAdminController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

router.use(protect);
router.get('/', listResultsForAdmin);
router.get('/:resultId', getResultForAdmin);

export default router;
