import { Result } from '../models/Result.js';
import { average, recentResultStats, weakChaptersFor } from '../services/performanceService.js';

// GET /api/v1/student/insights: the logged-in student's own learning picture.
// Learning-focused on purpose: no fee amounts here.
export async function getMyInsights(req, res) {
  const studentId = req.student._id;
  const [stats, weakChapters, latest] = await Promise.all([
    recentResultStats([studentId]),
    weakChaptersFor(studentId, 5),
    Result.find({ student: studentId }).sort({ submittedAt: -1 }).limit(5).select('percentage status submittedAt').lean()
  ]);
  const own = stats.get(String(studentId));
  const attendance = Number(req.student.attendancePercentage || 0);

  const tips = [];
  if (attendance < 80) tips.push('Your attendance is below 80%. You need 80% attendance for the certificate, so please attend classes regularly.');
  if (weakChapters.length) tips.push('Revise the chapters below and practice again before your next exam.');
  if (!latest.length) tips.push('You have not taken an exam yet. After finishing a chapter, try its practice exam.');

  res.json({
    attendancePercentage: attendance,
    examsTaken: own?.exams || 0,
    recentAveragePercent: own ? average(own.recent) : null,
    recentResults: latest.map((item) => ({ percentage: item.percentage, status: item.status, submittedAt: item.submittedAt })),
    weakChapters,
    tips
  });
}
