import mongoose from 'mongoose';
import { Result } from '../models/Result.js';

// Turns attendance, exam results and fees into one simple "needs attention" signal.
// The scoring is deliberately plain so a teacher can read the reasons and agree or disagree.

export const WEAK_CHAPTER_BELOW = 60; // average percent under this counts as weak
const RECENT_RESULTS = 3;
const NEW_STUDENT_ATTENDANCE_GRACE_DAYS = 14;
const NEW_STUDENT_FEE_GRACE_DAYS = 30;

export function average(numbers) {
  const valid = numbers.filter((value) => Number.isFinite(value));
  return valid.length ? Math.round((valid.reduce((a, b) => a + b, 0) / valid.length) * 10) / 10 : null;
}

/**
 * input: { attendance, totalFee, paidAmount, recent: [percentage newest first], lastStatus }
 * output: { score, level: 'High'|'Medium'|'Low', reasons: string[] }
 */
export function computeRisk({ attendance = 0, totalFee = 0, paidAmount = 0, recent = [], lastStatus = null, admissionDate = null }) {
  let score = 0;
  const reasons = [];

  // Brand-new students have 0% attendance and an unpaid balance simply because nothing has been
  // recorded yet. Do not flag them for that: attendance after 2 weeks, fees after 30 days.
  const ageDays = admissionDate ? (Date.now() - new Date(admissionDate).getTime()) / 86400000 : Infinity;

  const att = Number(attendance) || 0;
  if (ageDays < NEW_STUDENT_ATTENDANCE_GRACE_DAYS) {
    // too early to judge attendance
  } else if (att < 60) {
    score += 3;
    reasons.push(`Attendance very low (${att}%)`);
  } else if (att < 80) {
    score += 2;
    reasons.push(`Attendance below 80% (${att}%)`);
  }

  const avg = average(recent.slice(0, RECENT_RESULTS));
  if (avg !== null) {
    if (avg < 40) {
      score += 3;
      reasons.push(`Recent exam average is low (${avg}%)`);
    } else if (avg < 60) {
      score += 2;
      reasons.push(`Recent exam average is weak (${avg}%)`);
    }
  }
  if (lastStatus === 'Failed') {
    score += 1;
    reasons.push('Failed the latest exam');
  }

  const fee = Number(totalFee) || 0;
  const due = Math.max(fee - (Number(paidAmount) || 0), 0);
  if (fee > 0 && due > 0 && ageDays >= NEW_STUDENT_FEE_GRACE_DAYS) {
    const ratio = due / fee;
    if (ratio > 0.5) {
      score += 2;
      reasons.push(`More than half the fee is pending (Rs ${due})`);
    } else {
      score += 1;
      reasons.push(`Fee pending (Rs ${due})`);
    }
  }

  const level = score >= 5 ? 'High' : score >= 3 ? 'Medium' : 'Low';
  return { score, level, reasons };
}

// One query for ALL students: their latest results, newest first (no per-student queries).
export async function recentResultStats(studentIds = null) {
  const match = studentIds ? { student: { $in: studentIds } } : {};
  const rows = await Result.aggregate([
    { $match: match },
    { $sort: { student: 1, submittedAt: -1 } },
    {
      $group: {
        _id: '$student',
        recent: { $push: '$percentage' },
        lastStatus: { $first: '$status' },
        exams: { $sum: 1 }
      }
    },
    { $project: { recent: { $slice: ['$recent', RECENT_RESULTS] }, lastStatus: 1, exams: 1 } }
  ]);
  return new Map(rows.map((row) => [String(row._id), row]));
}

// Chapters where this student's exam average is below the line, weakest first.
export async function weakChaptersFor(studentId, limit = 5) {
  const rows = await Result.aggregate([
    { $match: { student: new mongoose.Types.ObjectId(String(studentId)) } },
    { $lookup: { from: 'examattempts', localField: 'examAttempt', foreignField: '_id', as: 'attempt' } },
    { $unwind: '$attempt' },
    { $match: { 'attempt.canonicalChapter': { $exists: true, $ne: null } } },
    {
      $group: {
        _id: { chapter: '$attempt.canonicalChapter', subject: '$attempt.canonicalSubject' },
        average: { $avg: '$percentage' },
        attempts: { $sum: 1 },
        lastAt: { $max: '$submittedAt' }
      }
    },
    { $match: { average: { $lt: WEAK_CHAPTER_BELOW } } },
    { $sort: { average: 1 } },
    { $limit: limit },
    { $lookup: { from: 'learningchapters', localField: '_id.chapter', foreignField: '_id', as: 'chapterDoc' } },
    { $lookup: { from: 'learningsubjects', localField: '_id.subject', foreignField: '_id', as: 'subjectDoc' } }
  ]);

  return rows.map((row) => ({
    chapterId: String(row._id.chapter),
    subjectId: row._id.subject ? String(row._id.subject) : '',
    chapterTitle: row.chapterDoc?.[0]?.title || 'Chapter',
    subjectTitle: row.subjectDoc?.[0]?.title || '',
    averagePercent: Math.round(row.average * 10) / 10,
    attempts: row.attempts,
    lastAt: row.lastAt
  }));
}
