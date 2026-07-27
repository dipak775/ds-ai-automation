import { Course } from '../models/Course.js';

const COURSE_STRING_LIMITS = {
  title: 180,
  name: 180,
  duration: 120,
  category: 120,
  mode: 80,
  certificate: 80,
  description: 3000,
  slug: 180,
  shortDescription: 300,
  thumbnail: 500,
  thumbnailUrl: 500,
  status: 40
};

function cleanString(value, maxLength = 500) {
  return String(value || '')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, maxLength);
}

function cleanStringArray(value, maxLength = 300) {
  if (!Array.isArray(value)) return [];
  return value.map((item) => cleanString(item, maxLength)).filter(Boolean);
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

function cleanCoursePayload(body = {}) {
  const payload = {};

  for (const field of Object.keys(COURSE_STRING_LIMITS)) {
    if (field in body) payload[field] = cleanString(body[field], COURSE_STRING_LIMITS[field]);
  }

  if ('fee' in body) {
    const fee = Number(body.fee);
    payload.fee = Number.isFinite(fee) && fee >= 0 ? fee : 0;
  }

  if ('active' in body) payload.active = Boolean(body.active);
  if ('publicVisible' in body) payload.publicVisible = Boolean(body.publicVisible);
  if ('featured' in body) payload.featured = Boolean(body.featured);
  if ('publicOrder' in body) payload.publicOrder = cleanInteger(body.publicOrder);
  if ('highlights' in body) payload.highlights = cleanStringArray(body.highlights);
  if ('syllabus' in body) payload.syllabus = cleanStringArray(body.syllabus);
  if ('thumbnail' in body) payload.thumbnail = cleanImageReference(body.thumbnail);
  if ('thumbnailUrl' in body) payload.thumbnailUrl = cleanImageReference(body.thumbnailUrl);

  if (payload.thumbnail && !payload.thumbnailUrl) payload.thumbnailUrl = payload.thumbnail;
  if (payload.thumbnailUrl && !payload.thumbnail) payload.thumbnail = payload.thumbnailUrl;

  return payload;
}

export async function listCourses(req, res) {
  const courses = await Course.find().sort({ createdAt: -1 });
  res.json(courses);
}

export async function createCourse(req, res) {
  const course = await Course.create(cleanCoursePayload(req.body));
  res.status(201).json(course);
}

export async function updateCourse(req, res) {
  const course = await Course.findByIdAndUpdate(req.params.id, cleanCoursePayload(req.body), {
    new: true,
    runValidators: true
  });

  if (!course) return res.status(404).json({ message: 'Course not found' });
  res.json(course);
}

export async function deleteCourse(req, res) {
  const course = await Course.findByIdAndDelete(req.params.id);

  if (!course) return res.status(404).json({ message: 'Course not found' });
  res.json({ message: 'Course deleted' });
}
