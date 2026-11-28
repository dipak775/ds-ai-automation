import { Course } from '../models/Course.js';
import { InstituteProfile } from '../models/InstituteProfile.js';
import { Lead } from '../models/Lead.js';
import { cleanText, isEmail, phoneDigits } from '../utils/validators.js';
import {
  serializePublicCourse,
  serializePublicLeadResponse,
  serializePublicSettings
} from '../utils/publicSerializers.js';

const MAX_MESSAGE_LENGTH = 1000;

function cleanString(value, maxLength = 500) {
  if (typeof value !== 'string' && typeof value !== 'number') return '';
  return cleanText(String(value), maxLength);
}

function normalizePhone(value) {
  return phoneDigits(cleanString(value, 30));
}

function validateRequired(fields) {
  const missing = Object.entries(fields)
    .filter(([, value]) => !cleanString(value))
    .map(([field]) => field);

  if (missing.length) {
    return `${missing.join(', ')} ${missing.length === 1 ? 'is' : 'are'} required`;
  }

  return '';
}

function validatePhone(phone) {
  return /^\d{10}$/.test(phone);
}

function getMessage(value) {
  const raw = typeof value === 'string' ? value.trim() : '';

  if (raw.length > MAX_MESSAGE_LENGTH) {
    const error = new Error(`Message must be ${MAX_MESSAGE_LENGTH} characters or less`);
    error.status = 400;
    throw error;
  }

  return cleanText(raw, MAX_MESSAGE_LENGTH);
}

function buildNote({ activityMessage, message, preferredDate, preferredTime, guardianName, whatsapp, address }) {
  const parts = [activityMessage];

  if (message) parts.push(`Message: ${message}`);
  if (preferredDate) parts.push(`Preferred date: ${preferredDate}`);
  if (preferredTime) parts.push(`Preferred time: ${preferredTime}`);
  if (guardianName) parts.push(`Guardian: ${guardianName}`);
  if (whatsapp) parts.push(`WhatsApp: ${whatsapp}`);
  if (address) parts.push(`Address: ${address}`);

  return parts.join('\n');
}

function timelineActivity(message) {
  return {
    type: 'Website',
    message,
    createdAt: new Date()
  };
}

// Bots fill every field, including the hidden "website" honeypot, and submit instantly.
// They get a normal-looking success response so they cannot tell they were filtered.
function looksLikeBot(body) {
  if (typeof body.website === 'string' && body.website.trim()) return true;
  const elapsed = Number(body.elapsedMs);
  return Number.isFinite(elapsed) && elapsed >= 0 && elapsed < 1200;
}

async function createOrUpdateLead({ body, requestType, requiredFields, activityMessage, successMessage }) {
  if (looksLikeBot(body)) {
    return { status: 201, body: { success: true, message: successMessage } };
  }

  const requiredError = validateRequired(requiredFields);

  if (requiredError) {
    return {
      status: 400,
      body: { success: false, message: requiredError }
    };
  }

  const phone = normalizePhone(body.phone);

  if (!validatePhone(phone)) {
    return {
      status: 400,
      body: { success: false, message: 'Phone must be a valid 10 digit number' }
    };
  }

  if (body.email && !isEmail(body.email)) {
    return {
      status: 400,
      body: { success: false, message: 'Enter a valid email address' }
    };
  }

  const message = getMessage(body.message);
  const name = cleanString(body.name, 120);
  const email = cleanString(body.email, 180);
  const interestedCourse = cleanString(body.interestedCourse, 180) || 'General Enquiry';
  const preferredDate = cleanString(body.preferredDate, 40);
  const preferredTime = cleanString(body.preferredTime, 40);
  const pageUrl = cleanString(body.pageUrl, 500);
  const campaign = cleanString(body.campaign, 180);
  const guardianName = cleanString(body.guardianName, 120);
  const whatsapp = normalizePhone(body.whatsapp);
  const address = cleanString(body.address, 500);
  const note = buildNote({
    activityMessage,
    message,
    preferredDate,
    preferredTime,
    guardianName,
    whatsapp,
    address
  });

  let lead = await Lead.findOne({ phone });

  if (lead) {
    // A public visitor can only know a lead's phone number, so a repeat submission must not change
    // anything an admin sees as verified (name, email, course, notes, message, status).
    // It only adds a short timeline entry that the admin can read.
    const detail = [activityMessage, message ? `Message: ${message.slice(0, 200)}` : '', preferredDate ? `Preferred date: ${preferredDate}` : '']
      .filter(Boolean)
      .join(' | ');
    lead.timeline = (lead.timeline || []).slice(-49);
    lead.timeline.push(timelineActivity(detail));
    await lead.save();
  } else {
    lead = await Lead.create({
      name,
      phone,
      email,
      interestedCourse,
      source: 'Website',
      status: 'New',
      requestType,
      message,
      preferredDate,
      preferredTime,
      pageUrl,
      campaign,
      notes: note,
      timeline: [timelineActivity(activityMessage)],
      metadata: {
        publicSource: 'Website',
        guardianName,
        whatsapp,
        address
      }
    });
  }

  return {
    status: 201,
    body: {
      success: true,
      message: successMessage,
      ...serializePublicLeadResponse(lead)
    }
  };
}

export async function getPublicCourses(req, res, next) {
  try {
    const courses = await Course.find({
      status: 'Active',
      active: true,
      publicVisible: { $ne: false }
    }).sort({ publicOrder: 1, title: 1, createdAt: -1 });

    res.json({ success: true, data: courses.map(serializePublicCourse) });
  } catch (error) {
    next(error);
  }
}

export async function getPublicFeaturedCourses(req, res, next) {
  try {
    const query = {
      status: 'Active',
      active: true,
      publicVisible: { $ne: false }
    };
    let courses = await Course.find({ ...query, featured: true }).sort({ publicOrder: 1, title: 1, createdAt: -1 });

    if (!courses.length) {
      courses = await Course.find(query).sort({ publicOrder: 1, title: 1, createdAt: -1 }).limit(6);
    }

    res.json({ success: true, data: courses.map(serializePublicCourse) });
  } catch (error) {
    next(error);
  }
}

export async function getPublicCourseBySlug(req, res, next) {
  try {
    const course = await Course.findOne({
      slug: cleanString(req.params.slug, 180).toLowerCase(),
      status: 'Active',
      active: true,
      publicVisible: { $ne: false }
    });

    if (!course) {
      return res.status(404).json({ success: false, message: 'Course not found' });
    }

    res.json({ success: true, data: serializePublicCourse(course) });
  } catch (error) {
    next(error);
  }
}

export async function getPublicSettings(req, res, next) {
  try {
    const profile = await InstituteProfile.findOne({ key: 'default' });
    res.json({ success: true, data: serializePublicSettings(profile) });
  } catch (error) {
    next(error);
  }
}

export async function createPublicEnquiry(req, res, next) {
  try {
    const result = await createOrUpdateLead({
      body: req.body,
      requestType: 'Enquiry',
      requiredFields: {
        name: req.body.name,
        phone: req.body.phone
      },
      activityMessage: 'Website enquiry submitted',
      successMessage: 'Enquiry submitted successfully'
    });

    res.status(result.status).json(result.body);
  } catch (error) {
    next(error);
  }
}

export async function createDemoBooking(req, res, next) {
  try {
    const result = await createOrUpdateLead({
      body: req.body,
      requestType: 'DemoBooking',
      requiredFields: {
        name: req.body.name,
        phone: req.body.phone,
        preferredDate: req.body.preferredDate,
        preferredTime: req.body.preferredTime
      },
      activityMessage: 'Demo booking submitted from website',
      successMessage: 'Demo booking submitted successfully'
    });

    res.status(result.status).json(result.body);
  } catch (error) {
    next(error);
  }
}

export async function createPublicAdmission(req, res, next) {
  try {
    const result = await createOrUpdateLead({
      body: req.body,
      requestType: 'AdmissionRequest',
      requiredFields: {
        name: req.body.name,
        phone: req.body.phone,
        interestedCourse: req.body.interestedCourse
      },
      activityMessage: 'Online admission request submitted',
      successMessage: 'Admission request submitted. Our team will review and contact you.'
    });

    res.status(result.status).json(result.body);
  } catch (error) {
    next(error);
  }
}
