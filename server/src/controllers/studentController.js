import mongoose from 'mongoose';
import { Course } from '../models/Course.js';
import { Enrollment } from '../models/Enrollment.js';
import { ExamAttempt } from '../models/ExamAttempt.js';
import { Payment } from '../models/Payment.js';
import { Result } from '../models/Result.js';
import { Student } from '../models/Student.js';
import { StudentAccount } from '../models/StudentAccount.js';
import { getCertificateEligibility, getFeeStatus } from '../utils/certificate.js';
import { CERTIFICATE_ID_PATTERN, LEGACY_CERTIFICATE_ID_PATTERN, generateCertificateId, maskName } from '../utils/certificateId.js';
import { httpError, pick } from '../utils/pick.js';
import { cleanText, isEmail, validatePhotoUrl } from '../utils/validators.js';
import { createDefaultPortalAccount } from '../services/portalAccountService.js';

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

  for (const field of ['name', 'guardianName', 'course', 'courseDuration', 'batchTiming', 'address']) {
    if (payload[field] !== undefined) {
      if (typeof payload[field] !== 'string') throw httpError(400, `${field} must be text`);
      payload[field] = cleanText(payload[field], field === 'address' ? 500 : 200);
    }
  }
  for (const field of ['phone', 'whatsapp']) {
    if (payload[field] !== undefined) {
      if (typeof payload[field] !== 'string' && typeof payload[field] !== 'number') throw httpError(400, `${field} must be text`);
      payload[field] = cleanText(String(payload[field]), 20);
    }
  }
  if (payload.email !== undefined) {
    payload.email = typeof payload.email === 'string' ? payload.email.trim() : '';
    if (payload.email && !isEmail(payload.email)) throw httpError(400, 'Enter a valid email address');
  }
  if (payload.photoUrl !== undefined) payload.photoUrl = validatePhotoUrl(payload.photoUrl);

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

// Records created before random certificate numbers existed get one the first time it is needed.
async function ensureCertificateIds(students) {
  for (const student of students) {
    if (student.certificateId) continue;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const certificateId = generateCertificateId();
      try {
        const result = await Student.updateOne({ _id: student._id, certificateId: { $exists: false } }, { $set: { certificateId } });
        if (result.modifiedCount === 1) student.certificateId = certificateId;
        break;
      } catch (error) {
        if (error?.code !== 11000) throw error;
      }
    }
  }
}

export async function listStudents(req, res) {
  const students = await Student.find().sort({ createdAt: -1 });
  await ensureCertificateIds(students);
  res.json(students);
}

export async function createStudent(req, res) {
  const payload = normalizeStudentPayload(req.body);
  const student = await Student.create(payload);
  // New students get a login right away (phone number + default password), so nothing is forgotten.
  const portalLogin = await createDefaultPortalAccount(student);
  res.status(201).json({ ...student.toJSON(), portalLogin });
}

export async function updateStudent(req, res) {
  assertId(req.params.id);
  const existingStudent = await Student.findById(req.params.id);

  if (!existingStudent) return res.status(404).json({ message: 'Student not found' });

  const payload = normalizeStudentPayload(req.body, existingStudent);
  const student = await Student.findByIdAndUpdate(req.params.id, payload, {
    returnDocument: 'after',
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
  await ensureCertificateIds(students);

  const report = students.map((student) => {
    const eligibility = getCertificateEligibility(student);
    const courseDuration = courseDurations.get(String(student.course || '').trim().toLowerCase()) || student.courseDuration || '';

    return {
      _id: student._id,
      certificateId: student.certificateId,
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
  const certificateId = String(req.params.certificateId || '').trim().toUpperCase().slice(0, 40);

  const notFound = () => res.status(404).json({
    certificateId,
    status: 'Not Found',
    message: 'Certificate not found or invalid.'
  });

  let student = null;
  let legacy = false;

  if (CERTIFICATE_ID_PATTERN.test(certificateId)) {
    student = await Student.findOne({ certificateId }).lean();
  } else if (LEGACY_CERTIFICATE_ID_PATTERN.test(certificateId)) {
    // Certificates printed before random numbers existed ("DSCI-" + 6 hex of the record id).
    // These can be guessed, so they only confirm validity and never reveal attendance or exam data.
    legacy = true;
    const suffix = certificateId.slice(5);
    const ids = await Student.find().select('_id').lean();
    const matches = ids.filter((item) => String(item._id).slice(-6).toUpperCase() === suffix);
    // An ambiguous short ID must never validate someone else's certificate.
    if (matches.length === 1) student = await Student.findById(matches[0]._id).lean();
  }

  if (!student) return notFound();

  const courses = await Course.find().select('title name duration');
  const courseDurations = getCourseDurationMap(courses);
  const eligibility = getCertificateEligibility(student);
  const courseDuration = courseDurations.get(String(student.course || '').trim().toLowerCase()) || student.courseDuration || '';

  res.json({
    certificateId,
    studentName: legacy ? maskName(student.name) : student.name,
    courseName: student.course,
    courseDuration,
    completionDate: student.completionDate,
    issueDate: student.completionDate || student.updatedAt || student.createdAt,
    grade: getGrade(student),
    ...(legacy ? {} : { attendance: student.attendancePercentage || 0, examStatus: student.examStatus }),
    status: eligibility.eligible ? 'Valid' : 'Not Eligible'
  });
}
