import express from 'express';
import {
  createTestimonial,
  deleteTestimonial,
  getTestimonial,
  listTestimonials,
  updateTestimonial
} from '../controllers/testimonialController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

router.use(protect);
router.route('/').get(listTestimonials).post(createTestimonial);
router.route('/:id').get(getTestimonial).put(updateTestimonial).delete(deleteTestimonial);

export default router;
