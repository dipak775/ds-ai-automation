import mongoose from 'mongoose';
import { Student } from '../models/Student.js';
import { TutorQuestion } from '../models/TutorQuestion.js';
import { average, computeRisk, recentResultStats, weakChaptersFor } from '../services/performanceService.js';
import { cached } from '../utils/cache.js';
import { httpError } from '../utils/pick.js';

const REPORT_CACHE_SECONDS = 60;

async function buildAtRiskList() {
  const [students, stats] = await Promise.all([
    Student.find({ status: 'Active' })
      .select('name phone course attendancePercentage totalFee paidAmount admissionDate')
      .lean(),
    recentResultStats()
  ]);

  return students
    .map((student) => {
      const own = stats.get(String(student._id));
      const risk = computeRisk({
        attendance: student.attendancePercentage,
        totalFee: student.totalFee,
        paidAmount: student.paidAmount,
        recent: own?.recent || [],
        lastStatus: own?.lastStatus || null,
        admissionDate: student.admissionDate
      });
      return {
        studentId: String(student._id),
        name: student.name,
        phone: student.phone,
        course: student.course,
        attendancePercentage: student.attendancePercentage || 0,
        dueAmount: Math.max((student.totalFee || 0) - (student.paidAmount || 0), 0),
        examsTaken: own?.exams || 0,
        recentAveragePercent: own ? average(own.recent) : null,
        ...risk
      };
    })
    .filter((item) => item.level !== 'Low')
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
}

export async function listAtRisk(req, res) {
  const level = ['High', 'Medium'].includes(req.query.level) ? req.query.level : '';
  const all = await cached('report:at-risk', REPORT_CACHE_SECONDS, buildAtRiskList);
  const items = (level ? all.filter((item) => item.level === level) : all).slice(0, 300);
  res.json({
    count: items.length,
    high: all.filter((item) => item.level === 'High').length,
    medium: all.filter((item) => item.level === 'Medium').length,
    items
  });
}

export async function getStudentReport(req, res) {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) throw httpError(400, 'Invalid student id');
  const student = await Student.findById(req.params.id)
    .select('name course attendancePercentage totalFee paidAmount status admissionDate')
    .lean();
  if (!student) throw httpError(404, 'Student not found');

  const [stats, weakChapters] = await Promise.all([recentResultStats([student._id]), weakChaptersFor(student._id, 8)]);
  const own = stats.get(String(student._id));
  const risk = computeRisk({
    attendance: student.attendancePercentage,
    totalFee: student.totalFee,
    paidAmount: student.paidAmount,
    recent: own?.recent || [],
    lastStatus: own?.lastStatus || null,
    admissionDate: student.admissionDate
  });

  res.json({
    studentId: String(student._id),
    name: student.name,
    course: student.course,
    examsTaken: own?.exams || 0,
    recentAveragePercent: own ? average(own.recent) : null,
    weakChapters,
    ...risk
  });
}

// Questions students asked the AI tutor that the notes could not answer: topics to add to the notes.
export async function listTutorGaps(req, res) {
  const rows = await cached('report:tutor-gaps', REPORT_CACHE_SECONDS, () =>
    TutorQuestion.aggregate([
      { $match: { answered: false, createdAt: { $gte: new Date(Date.now() - 60 * 24 * 3600 * 1000) } } },
      { $group: { _id: { $toLower: '$question' }, count: { $sum: 1 }, lastAsked: { $max: '$createdAt' } } },
      { $sort: { count: -1, lastAsked: -1 } },
      { $limit: 30 }
    ])
  );
  res.json({ items: rows.map((row) => ({ question: row._id, count: row.count, lastAsked: row.lastAsked })) });
}
