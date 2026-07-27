import express from 'express';
import {
  createDemoBooking,
  createPublicAdmission,
  createPublicEnquiry,
  getPublicCourseBySlug,
  getPublicCourses,
  getPublicFeaturedCourses,
  getPublicSettings
} from '../controllers/publicController.js';
import { listPublicTestimonials } from '../controllers/testimonialController.js';
import { rateLimit } from '../middleware/security.js';

const router = express.Router();
const publicFormRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: 'Too many submissions. Please wait and try again.'
});

router.get('/courses', getPublicCourses);
router.get('/courses/featured', getPublicFeaturedCourses);
router.get('/courses/:slug', getPublicCourseBySlug);
router.get('/testimonials', listPublicTestimonials);
router.get('/settings', getPublicSettings);
router.post('/enquiries', publicFormRateLimit, createPublicEnquiry);
router.post('/demo-bookings', publicFormRateLimit, createDemoBooking);
router.post('/admissions', publicFormRateLimit, createPublicAdmission);

export default router;
