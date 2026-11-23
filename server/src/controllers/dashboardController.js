import { Course } from '../models/Course.js';
import { Lead } from '../models/Lead.js';
import { Student } from '../models/Student.js';
import { Payment } from '../models/Payment.js';
import { Enrollment } from '../models/Enrollment.js';
import { getCertificateEligibility } from '../utils/certificate.js';

async function optionalMetric(operation, fallback) {
  try {
    return await operation;
  } catch {
    return fallback;
  }
}

export async function getSummary(req, res) {
  const today = new Date();
  today.setHours(23, 59, 59, 999);

  const [
    courses,
    leads,
    students,
    newLeads,
    activeStudents,
    convertedLeads,
    allStudents,
    pendingLeadFollowUps,
    pendingStudentFollowUps,
    payments,
    enrollments,
    activeEnrollments
  ] = await Promise.all([
    Course.countDocuments(),
    Lead.countDocuments(),
    Student.countDocuments(),
    Lead.countDocuments({ status: 'New' }),
    Student.countDocuments({ status: 'Active' }),
    Lead.countDocuments({ status: 'Converted' }),
    Student.find().select('totalFee paidAmount attendancePercentage status examStatus feeStatus').lean(),
    Lead.find({ nextFollowUpDate: { $lte: today }, followUpStatus: { $ne: 'Done' } })
      .select('name phone interestedCourse status nextFollowUpDate followUpStatus')
      .sort({ nextFollowUpDate: 1 })
      .limit(8),
    Student.find({ nextFollowUpDate: { $lte: today }, followUpStatus: { $ne: 'Done' } })
      .select('name phone course status nextFollowUpDate followUpStatus')
      .sort({ nextFollowUpDate: 1 })
      .limit(8),
    optionalMetric(Payment.countDocuments(), 0),
    optionalMetric(Enrollment.countDocuments(), 0),
    optionalMetric(Enrollment.countDocuments({ status: 'Active' }), 0)
  ]);

  const totalPendingPayments = allStudents.reduce((sum, student) => {
    return sum + Math.max((student.totalFee || 0) - (student.paidAmount || 0), 0);
  }, 0);
  const belowAttendanceStudents = allStudents.filter((student) => (student.attendancePercentage || 0) < 80);
  const certificateEligibleStudents = allStudents.filter((student) => getCertificateEligibility(student).eligible);
  const pendingFollowUps = [
    ...pendingLeadFollowUps.map((lead) => ({ ...lead.toObject(), type: 'Lead', course: lead.interestedCourse })),
    ...pendingStudentFollowUps.map((student) => ({ ...student.toObject(), type: 'Student' }))
  ];

  res.json({
    courses,
    leads,
    students,
    payments,
    enrollments,
    activeEnrollments,
    newLeads,
    activeStudents,
    convertedLeads,
    totalPendingPayments,
    todaysFollowUps: pendingFollowUps.length,
    belowAttendanceStudents: belowAttendanceStudents.length,
    certificateEligibleStudents: certificateEligibleStudents.length,
    pendingFollowUps
  });
}
