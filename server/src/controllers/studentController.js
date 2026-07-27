import { Student } from '../models/Student.js';
import { Course } from '../models/Course.js';

function getFeeStatus(totalFee, paidAmount) {
  if (totalFee > 0 && paidAmount >= totalFee) return 'Paid';
  if (paidAmount > 0) return 'Partial';
  return 'Pending';
}

function getCertificateEligibility(student) {
  const totalFee = student.totalFee || 0;
  const paidAmount = student.paidAmount || 0;
  const checks = {
    courseCompleted: student.status === 'Completed',
    examPassed: ['Passed', 'Completed'].includes(student.examStatus),
    attendanceOk: (student.attendancePercentage || 0) >= 80,
    paymentCompleted: student.feeStatus === 'Paid' || (totalFee > 0 && paidAmount >= totalFee)
  };

  return {
    checks,
    eligible: Object.values(checks).every(Boolean),
    dueAmount: Math.max(totalFee - paidAmount, 0)
  };
}

function getCertificateId(student) {
  return `DSCI-${String(student._id).slice(-6).toUpperCase()}`;
}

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
  const totalFee = body.totalFee ?? existingStudent?.totalFee ?? 0;
  const paidAmount = body.paidAmount ?? existingStudent?.paidAmount ?? 0;
  const payload = {
    ...body,
    paidAmount,
    feeStatus: getFeeStatus(Number(totalFee || 0), Number(paidAmount || 0))
  };

  for (const field of ['admissionDate', 'completionDate', 'nextFollowUpDate']) {
    if (payload[field] === '') {
      payload[field] = undefined;
    }
  }

  if (payload.courseId === '') {
    payload.courseId = undefined;
  }

  return payload;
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
  const student = await Student.findByIdAndDelete(req.params.id);

  if (!student) return res.status(404).json({ message: 'Student not found' });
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
  const certificateId = String(req.params.certificateId || '').toUpperCase();
  const [students, courses] = await Promise.all([
    Student.find().select('name course courseDuration completionDate status examStatus attendancePercentage totalFee paidAmount feeStatus createdAt updatedAt'),
    Course.find().select('title name duration')
  ]);
  const courseDurations = getCourseDurationMap(courses);
  const student = students.find((entry) => getCertificateId(entry) === certificateId);

  if (!student) {
    return res.status(404).json({
      certificateId,
      status: 'Not Found',
      message: 'Certificate not found or invalid.'
    });
  }

  const eligibility = getCertificateEligibility(student);
  const courseDuration = courseDurations.get(String(student.course || '').trim().toLowerCase()) || student.courseDuration || '';

  res.json({
    certificateId,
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
