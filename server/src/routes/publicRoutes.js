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
import { chat, chatStart } from '../controllers/publicChatController.js';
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

// The chatbot is public, so it gets its own limit per IP on top of the global one.
const publicChatRateLimit = rateLimit({
  name: 'public-chat',
  windowMs: 15 * 60 * 1000,
  max: 40,
  message: 'You are sending messages too fast. Please wait a little and try again.'
});

router.get('/chat/start', chatStart);
router.post('/chat', publicChatRateLimit, chat);
router.get('/courses', getPublicCourses);
router.get('/courses/featured', getPublicFeaturedCourses);
router.get('/courses/:slug', getPublicCourseBySlug);
router.get('/testimonials', listPublicTestimonials);
router.get('/settings', getPublicSettings);
router.post('/enquiries', publicFormRateLimit, publicPhoneRateLimit, createPublicEnquiry);
router.post('/demo-bookings', publicFormRateLimit, publicPhoneRateLimit, createDemoBooking);
router.post('/admissions', publicFormRateLimit, publicPhoneRateLimit, createPublicAdmission);

export default router;
