import mongoose from 'mongoose';
import { Course } from '../models/Course.js';
import { Enrollment } from '../models/Enrollment.js';
import { ExamAttempt } from '../models/ExamAttempt.js';
import { Payment } from '../models/Payment.js';
import { Result } from '../models/Result.js';
import { Student } from '../models/Student.js';
import { StudentAccount } from '../models/StudentAccount.js';
import { getCertificateEligibility, getCertificateId, getFeeStatus } from '../utils/certificate.js';
import { httpError, pick } from '../utils/pick.js';

const STUDENT_FIELDS = [
  'name', 'guardianName', 'phone', 'whatsapp', 'email', 'photoUrl', 'address', 'courseId', 'course',
  'courseDuration', 'batchTiming', 'admissionDate', 'completionDate', 'totalFee', 'attendancePercentage',
  'examStatus', 'nextFollowUpDate', 'followUpStatus', 'status'
];

function getGrade(student) {
  const attendance = Number(student.attendancePercentage || 0);
  if (attendance >= 95) return 'A+';
  if (attendance >= 90) return 'A';
  if (attendance >= 85) return 'B+';
  return 'B';
}

function getCourseDurationMap(courses) {
  const courseDurations = new Map();

  for (const course of courses) {
    for (const key of [course.title, course.name]) {
      if (key) courseDurations.set(key.trim().toLowerCase(), course.duration);
    }
  }

  return courseDurations;
}

function normalizeStudentPayload(body, existingStudent) {
  const payload = pick(body, STUDENT_FIELDS);
  const totalFee = Number(payload.totalFee ?? existingStudent?.totalFee ?? 0) || 0;
  // paidAmount is owned by the Payments module; keep the stored value and only re-derive the status.
  const paidAmount = existingStudent?.paidAmount ?? 0;
  payload.feeStatus = getFeeStatus(totalFee, paidAmount);

  for (const field of ['admissionDate', 'completionDate', 'nextFollowUpDate']) {
    if (payload[field] === '') payload[field] = undefined;
  }

  if (payload.courseId === '') payload.courseId = undefined;
  if (payload.attendancePercentage !== undefined) {
    const attendance = Number(payload.attendancePercentage);
    if (!Number.isFinite(attendance) || attendance < 0 || attendance > 100) {
      throw httpError(400, 'Attendance must be between 0 and 100');
    }
    payload.attendancePercentage = attendance;
  }

  return payload;
}

function assertId(id) {
  if (!mongoose.Types.ObjectId.isValid(id)) throw httpError(400, 'Invalid student id');
}

export async function listStudents(req, res) {
  const students = await Student.find().sort({ createdAt: -1 });
  res.json(students);
}

export async function createStudent(req, res) {
  const payload = normalizeStudentPayload(req.body);
  const student = await Student.create(payload);
  res.status(201).json(student);
}

export async function updateStudent(req, res) {
  assertId(req.params.id);
  const existingStudent = await Student.findById(req.params.id);

  if (!existingStudent) return res.status(404).json({ message: 'Student not found' });

  const payload = normalizeStudentPayload(req.body, existingStudent);
  const student = await Student.findByIdAndUpdate(req.params.id, payload, {
    new: true,
    runValidators: true
  });

  res.json(student);
}

export async function deleteStudent(req, res) {
  assertId(req.params.id);
  const student = await Student.findByIdAndDelete(req.params.id);

  if (!student) return res.status(404).json({ message: 'Student not found' });

  // Remove dependent records so no orphaned payments, portal logins or enrollments remain.
  await Promise.all([
    Payment.deleteMany({ student: student._id }),
    Enrollment.deleteMany({ student: student._id }),
    StudentAccount.deleteMany({ student: student._id }),
    ExamAttempt.deleteMany({ student: student._id }),
    Result.deleteMany({ student: student._id })
  ]);
  res.json({ message: 'Student deleted' });
}

export async function certificateReport(req, res) {
  const [students, courses] = await Promise.all([
    Student.find().sort({ name: 1 }),
    Course.find().select('title name duration')
  ]);
  const courseDurations = getCourseDurationMap(courses);

  const report = students.map((student) => {
    const eligibility = getCertificateEligibility(student);
    const courseDuration = courseDurations.get(String(student.course || '').trim().toLowerCase()) || student.courseDuration || '';

    return {
      _id: student._id,
      name: student.name,
      phone: student.phone,
      photoUrl: student.photoUrl || '',
      course: student.course,
      courseDuration,
      admissionDate: student.admissionDate,
      completionDate: student.completionDate,
      status: student.status,
      examStatus: student.examStatus,
      attendancePercentage: student.attendancePercentage || 0,
      totalFee: student.totalFee || 0,
      paidAmount: student.paidAmount || 0,
      dueAmount: eligibility.dueAmount,
      eligible: eligibility.eligible,
      checks: eligibility.checks
    };
  });

  res.json({
    eligible: report.filter((student) => student.eligible),
    notEligible: report.filter((student) => !student.eligible)
  });
}

export async function verifyCertificate(req, res) {
  const certificateId = String(req.params.certificateId || '').trim().toUpperCase();
  const match = certificateId.match(/^DSCI-([0-9A-F]{6})$/);

  const notFound = () => res.status(404).json({
    certificateId,
    status: 'Not Found',
    message: 'Certificate not found or invalid.'
  });

  if (!match) return notFound();

  // Match on the ID suffix in the database instead of loading every student.
  const candidates = await Student.aggregate([
    { $addFields: { idText: { $toString: '$_id' } } },
    { $match: { $expr: { $eq: [{ $toUpper: { $substrCP: ['$idText', 18, 6] } }, match[1]] } } },
    { $project: { idText: 0 } },
    { $limit: 2 }
  ]);

  // An ambiguous short ID must never validate someone else's certificate.
  if (candidates.length !== 1) return notFound();
  const student = candidates[0];

  const courses = await Course.find().select('title name duration');
  const courseDurations = getCourseDurationMap(courses);
  const eligibility = getCertificateEligibility(student);
  const courseDuration = courseDurations.get(String(student.course || '').trim().toLowerCase()) || student.courseDuration || '';

  res.json({
    certificateId: getCertificateId(student),
    studentName: student.name,
    courseName: student.course,
    courseDuration,
    completionDate: student.completionDate,
    issueDate: student.completionDate || student.updatedAt || student.createdAt,
    grade: getGrade(student),
    attendance: student.attendancePercentage || 0,
    examStatus: student.examStatus,
    status: eligibility.eligible ? 'Valid' : 'Not Eligible'
  });
}
