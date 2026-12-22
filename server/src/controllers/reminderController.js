import mongoose from 'mongoose';
import { ReminderLog } from '../models/ReminderLog.js';
import { Student } from '../models/Student.js';
import {
  COOLDOWN_HOURS,
  buildFeeMessage,
  buildWhatsAppLink,
  cooldownRemainingMs,
  dueAmountOf,
  reminderProvider,
  sendWhatsAppTemplate
} from '../services/feeReminderService.js';
import { httpError } from '../utils/pick.js';
import { cleanText } from '../utils/validators.js';

const MAX_LIST = 500;
const MAX_BATCH = 50;
const STUDENT_FIELDS = 'name phone whatsapp course totalFee paidAmount status';

function pickLang(value) {
  return value === 'en' ? 'en' : 'bn';
}

async function lastReminders(studentIds) {
  if (!studentIds.length) return new Map();
  const rows = await ReminderLog.aggregate([
    { $match: { student: { $in: studentIds }, status: 'Sent' } },
    { $sort: { createdAt: -1 } },
    { $group: { _id: '$student', createdAt: { $first: '$createdAt' } } }
  ]);
  return new Map(rows.map((row) => [String(row._id), row.createdAt]));
}

async function studentsWithDue(filter = {}) {
  return Student.find({
    status: 'Active',
    $expr: { $gt: [{ $subtract: [{ $ifNull: ['$totalFee', 0] }, { $ifNull: ['$paidAmount', 0] }] }, 0] },
    ...filter
  })
    .select(STUDENT_FIELDS)
    .lean();
}

export async function getReminderConfig(req, res) {
  const provider = reminderProvider();
  res.json({ provider, autoSendEnabled: provider !== 'manual', cooldownHours: COOLDOWN_HOURS });
}

export async function listFeeReminders(req, res) {
  const lang = pickLang(req.query.lang);
  const search = cleanText(typeof req.query.q === 'string' ? req.query.q : '', 60).toLowerCase();

  const students = await studentsWithDue();
  const reminded = await lastReminders(students.map((student) => student._id));

  const items = students
    .filter((student) => !search || `${student.name} ${student.phone} ${student.course}`.toLowerCase().includes(search))
    .map((student) => {
      const message = buildFeeMessage(student, lang);
      const lastReminderAt = reminded.get(String(student._id)) || null;
      return {
        studentId: String(student._id),
        name: student.name,
        phone: student.phone,
        course: student.course,
        totalFee: student.totalFee || 0,
        paidAmount: student.paidAmount || 0,
        dueAmount: dueAmountOf(student),
        message,
        waLink: buildWhatsAppLink(student, message),
        lastReminderAt,
        cooldownRemainingMinutes: Math.ceil(cooldownRemainingMs(lastReminderAt) / 60000)
      };
    })
    .sort((a, b) => b.dueAmount - a.dueAmount)
    .slice(0, MAX_LIST);

  res.json({
    count: items.length,
    totalDue: items.reduce((sum, item) => sum + item.dueAmount, 0),
    items
  });
}

// The admin opened WhatsApp (wa.me link) or phoned the student and confirms it was done.
export async function logManualReminder(req, res) {
  const studentId = req.body?.studentId;
  if (!mongoose.Types.ObjectId.isValid(studentId)) throw httpError(400, 'A valid student is required');
  const channel = ['WhatsApp', 'SMS', 'Call'].includes(req.body?.channel) ? req.body.channel : 'WhatsApp';

  const student = await Student.findById(studentId).select(STUDENT_FIELDS).lean();
  if (!student) throw httpError(404, 'Student not found');

  const log = await ReminderLog.create({
    student: student._id,
    channel,
    via: 'manual',
    status: 'Sent',
    dueAmount: dueAmountOf(student),
    sentBy: req.user._id
  });
  res.status(201).json({ id: String(log._id), createdAt: log.createdAt });
}

// Automatic sending through the WhatsApp Cloud API. Off unless fully configured on the server.
export async function sendFeeReminders(req, res) {
  if (reminderProvider() === 'manual') {
    throw httpError(409, 'Automatic sending is not configured. Use the WhatsApp button, or set up the WhatsApp Cloud API in server/.env.');
  }

  const rawIds = Array.isArray(req.body?.studentIds) ? req.body.studentIds : [];
  const ids = [...new Set(rawIds.map(String))];
  if (!ids.length) throw httpError(400, 'Select at least one student');
  if (ids.length > MAX_BATCH) throw httpError(400, `You can send at most ${MAX_BATCH} reminders at a time`);
  if (!ids.every((id) => mongoose.Types.ObjectId.isValid(id))) throw httpError(400, 'Invalid student id in the list');
  const force = req.body?.force === true;

  // The amount and the student come from the database now, not from what the browser claims.
  const students = await studentsWithDue({ _id: { $in: ids } });
  const found = new Map(students.map((student) => [String(student._id), student]));
  const reminded = await lastReminders(students.map((student) => student._id));

  const results = [];
  for (const id of ids) {
    const student = found.get(id);
    if (!student) {
      results.push({ studentId: id, status: 'Skipped', reason: 'No pending fee, or student is not active' });
      continue;
    }
    if (!force && cooldownRemainingMs(reminded.get(id)) > 0) {
      results.push({ studentId: id, status: 'Skipped', reason: `Already reminded within ${COOLDOWN_HOURS} hours` });
      continue;
    }

    const outcome = await sendWhatsAppTemplate(student);
    await ReminderLog.create({
      student: student._id,
      channel: 'WhatsApp',
      via: 'whatsapp_cloud',
      status: outcome.ok ? 'Sent' : 'Failed',
      dueAmount: dueAmountOf(student),
      error: outcome.ok ? '' : outcome.error,
      providerMessageId: outcome.providerMessageId || '',
      sentBy: req.user._id
    }).catch(() => {});
    results.push(
      outcome.ok
        ? { studentId: id, status: 'Sent' }
        : { studentId: id, status: 'Failed', reason: outcome.error }
    );
  }

  res.json({
    sent: results.filter((item) => item.status === 'Sent').length,
    failed: results.filter((item) => item.status === 'Failed').length,
    skipped: results.filter((item) => item.status === 'Skipped').length,
    results
  });
}
