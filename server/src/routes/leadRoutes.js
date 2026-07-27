import express from 'express';
import { createLead, deleteLead, listLeads, updateLead } from '../controllers/leadController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

router.use(protect);
router.route('/').get(listLeads).post(createLead);
router.route('/:id').put(updateLead).delete(deleteLead);

export default router;
