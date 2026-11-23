import jwt from 'jsonwebtoken';
import { Enrollment } from '../models/Enrollment.js';
import { StudentAccount } from '../models/StudentAccount.js';
import {
  isValidPasswordPolicy,
  normalizePhone,
  serializeStudentEnrollment,
  serializeStudentProfile
} from '../utils/studentPortalSerializers.js';
import { isAccessWindowValid } from '../middleware/studentAccess.js';

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_MS = 15 * 60 * 1000;

function signStudentToken(account) {
  return jwt.sign(
    {
      sub: account._id.toString(),
      studentId: account.student._id.toString(),
      role: 'student',
      tokenType: 'student'
    },
    process.env.JWT_SECRET,
    { algorithm: 'HS256', expiresIn: '8h' }
  );
}

function invalidLogin(res) {
  return res.status(401).json({ message: 'Invalid phone or password' });
}

export async function loginStudent(req, res) {
  const phoneNormalized = normalizePhone(req.body?.phone);
  const password = String(req.body?.password || '');

  if (!phoneNormalized || !password) {
    return res.status(400).json({ message: 'Phone and password are required' });
  }

  const account = await StudentAccount.findOne({ phoneNormalized }).select('+password').populate('student');

  if (!account) return invalidLogin(res);
  if (account.status !== 'Active') return res.status(403).json({ message: 'Student account disabled' });
  if (account.isLocked()) return res.status(429).json({ message: 'Student account temporarily locked' });
  if (!account.student || account.student.status !== 'Active') {
    return res.status(403).json({ message: 'Student is not active' });
  }

  const matched = await account.matchPassword(password);

  if (!matched) {
    account.failedLoginAttempts = (account.failedLoginAttempts || 0) + 1;
    if (account.failedLoginAttempts >= MAX_FAILED_ATTEMPTS) {
      account.lockedUntil = new Date(Date.now() + LOCK_MS);
    }
    await account.save({ validateBeforeSave: false });
    return invalidLogin(res);
  }

  account.failedLoginAttempts = 0;
  account.lockedUntil = null;
  account.lastLoginAt = new Date();
  await account.save({ validateBeforeSave: false });

  res.json({
    token: signStudentToken(account),
    ...serializeStudentProfile(account.student, account)
  });
}

export async function getStudentProfile(req, res) {
  res.json(serializeStudentProfile(req.student, req.studentAccount));
}

export async function listMyCourses(req, res) {
  const enrollments = await Enrollment.find({
    student: req.student._id,
    status: 'Active'
  })
    .populate('course', 'title name duration category thumbnail thumbnailUrl status active')
    .sort({ grantedAt: -1 });

  const current = enrollments.filter((enrollment) => {
    const course = enrollment.course;
    return isAccessWindowValid(enrollment) && course && course.active !== false && course.status === 'Active';
  });

  res.json({ courses: current.map(serializeStudentEnrollment) });
}

export { isValidPasswordPolicy };
