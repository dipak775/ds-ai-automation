import mongoose from 'mongoose';
import { Testimonial } from '../models/Testimonial.js';
import { serializePublicTestimonial } from '../utils/publicSerializers.js';

const TEXT_LIMITS = {
  studentName: 100,
  courseName: 150,
  reviewText: 1000,
  photo: 500
};

function cleanString(value, maxLength = 500) {
  return String(value || '')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, maxLength);
}

function cleanInteger(value, fallback = 0) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.max(-10000, Math.min(10000, Math.trunc(number)));
}

function cleanImageReference(value) {
  const text = cleanString(value, 500);
  if (!text) return '';
  if (text.startsWith('/') && !text.includes('..')) return text;
  try {
    const url = new URL(text);
    if (['http:', 'https:'].includes(url.protocol)) return url.toString();
  } catch {
    return '';
  }
  return '';
}

function cleanRating(value) {
  const rating = Number(value);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    const error = new Error('Rating must be an integer from 1 to 5');
    error.status = 400;
    throw error;
  }
  return rating;
}

function assertObjectId(id) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    const error = new Error('Invalid testimonial id');
    error.status = 400;
    throw error;
  }
}

function cleanTestimonialPayload(body = {}, { partial = false } = {}) {
  const payload = {};

  for (const [field, limit] of Object.entries(TEXT_LIMITS)) {
    if (field in body) payload[field] = cleanString(body[field], limit);
  }

  if ('photo' in body) payload.photo = cleanImageReference(body.photo);
  if ('rating' in body) payload.rating = cleanRating(body.rating);
  if ('verified' in body) payload.verified = Boolean(body.verified);
  if ('permissionConfirmed' in body) payload.permissionConfirmed = Boolean(body.permissionConfirmed);
  if ('published' in body) payload.published = Boolean(body.published);
  if ('displayOrder' in body) payload.displayOrder = cleanInteger(body.displayOrder);

  const candidate = { ...body, ...payload };
  const requiredFields = ['studentName', 'courseName', 'reviewText'];
  for (const field of requiredFields) {
    if (!partial || field in body) {
      if (!cleanString(candidate[field], TEXT_LIMITS[field])) {
        const error = new Error(`${field} is required`);
        error.status = 400;
        throw error;
      }
    }
  }

  if (!partial && !('rating' in body)) {
    const error = new Error('Rating is required');
    error.status = 400;
    throw error;
  }

  if (payload.published && !candidate.permissionConfirmed) {
    const error = new Error('Permission must be confirmed before publishing');
    error.status = 400;
    throw error;
  }

  if ('permissionConfirmed' in payload && !payload.permissionConfirmed) {
    payload.published = false;
  }

  return payload;
}

function handleControllerError(error, next) {
  if (error.status) return next(error);
  if (error.name === 'ValidationError') {
    error.status = 400;
    error.message = Object.values(error.errors).map((item) => item.message).join(', ');
  }
  return next(error);
}

export async function listTestimonials(req, res, next) {
  try {
    const testimonials = await Testimonial.find().sort({ displayOrder: 1, createdAt: -1 });
    res.json(testimonials);
  } catch (error) {
    next(error);
  }
}

export async function getTestimonial(req, res, next) {
  try {
    assertObjectId(req.params.id);
    const testimonial = await Testimonial.findById(req.params.id);
    if (!testimonial) return res.status(404).json({ message: 'Testimonial not found' });
    res.json(testimonial);
  } catch (error) {
    handleControllerError(error, next);
  }
}

export async function createTestimonial(req, res, next) {
  try {
    const payload = cleanTestimonialPayload(req.body);
    const testimonial = await Testimonial.create({
      ...payload,
      createdBy: req.user?._id
    });
    res.status(201).json(testimonial);
  } catch (error) {
    handleControllerError(error, next);
  }
}

export async function updateTestimonial(req, res, next) {
  try {
    assertObjectId(req.params.id);
    const existing = await Testimonial.findById(req.params.id);
    if (!existing) return res.status(404).json({ message: 'Testimonial not found' });

    const payload = cleanTestimonialPayload(
      {
        ...existing.toObject(),
        ...req.body
      },
      { partial: false }
    );

    Object.assign(existing, payload);
    await existing.save();
    res.json(existing);
  } catch (error) {
    handleControllerError(error, next);
  }
}

export async function deleteTestimonial(req, res, next) {
  try {
    assertObjectId(req.params.id);
    const testimonial = await Testimonial.findByIdAndDelete(req.params.id);
    if (!testimonial) return res.status(404).json({ message: 'Testimonial not found' });
    res.json({ message: 'Testimonial deleted' });
  } catch (error) {
    handleControllerError(error, next);
  }
}

export async function listPublicTestimonials(req, res, next) {
  try {
    const testimonials = await Testimonial.find({
      published: true,
      permissionConfirmed: true
    }).sort({ displayOrder: 1, createdAt: -1 });

    res.json({ success: true, data: testimonials.map(serializePublicTestimonial) });
  } catch (error) {
    next(error);
  }
}
