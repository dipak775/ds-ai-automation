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
import { rateLimit } from '../middleware/rateLimiter.js';

const router = express.Router();
const publicFormRateLimit = rateLimit({
  name: 'public-form',
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: 'Too many submissions. Please wait and try again.'
});
// Same phone number cannot be spammed from many IPs either.
const publicPhoneRateLimit = rateLimit({
  name: 'public-phone',
  windowMs: 60 * 60 * 1000,
  max: 5,
  keyFn: (req) => String(req.body?.phone || '').replace(/\D/g, '').slice(-10) || 'none',
  message: 'Too many submissions for this phone number. Please wait and try again.'
});

router.get('/courses', getPublicCourses);
router.get('/courses/featured', getPublicFeaturedCourses);
router.get('/courses/:slug', getPublicCourseBySlug);
router.get('/testimonials', listPublicTestimonials);
router.get('/settings', getPublicSettings);
router.post('/enquiries', publicFormRateLimit, publicPhoneRateLimit, createPublicEnquiry);
router.post('/demo-bookings', publicFormRateLimit, publicPhoneRateLimit, createDemoBooking);
router.post('/admissions', publicFormRateLimit, publicPhoneRateLimit, createPublicAdmission);

export default router;
