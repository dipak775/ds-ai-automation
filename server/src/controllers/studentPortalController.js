import bcrypt from 'bcryptjs';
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
import { clearFailures, clientIp, failureCount, recordFailure } from '../middleware/rateLimiter.js';
import { PORTAL_STUDENT_STATUSES } from '../utils/studentStatus.js';

const IP_FAILURE_LIMIT = 5;
const IP_FAILURE_WINDOW_MS = 15 * 60 * 1000;
const ACCOUNT_FAILURE_LIMIT = 40;
const ACCOUNT_FAILURE_WINDOW_MS = 60 * 60 * 1000;
const DUMMY_HASH = bcrypt.hashSync('timing-equalizer-password', 10);
const LOGIN_FAILED_MESSAGE = 'Invalid phone or password, or the account is not active. Please contact the institute if you need help.';

function signStudentToken(account) {
  return jwt.sign(
    {
      sub: account._id.toString(),
      studentId: account.student._id.toString(),
      role: 'student',
      tokenType: 'student',
      tv: account.tokenVersion || 0
    },
    process.env.JWT_SECRET,
    { algorithm: 'HS256', expiresIn: '8h' }
  );
}

export async function loginStudent(req, res) {
  const phoneNormalized = typeof req.body?.phone === 'string' ? normalizePhone(req.body.phone) : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!phoneNormalized || !password) {
    return res.status(400).json({ message: 'Phone and password are required' });
  }
  if (password.length > 200) return res.status(401).json({ message: LOGIN_FAILED_MESSAGE });

  // Failures are counted per (IP + phone) and per phone. An attacker typing wrong passwords for
  // somebody else's number only blocks their own IP, never the real student.
  const ipKey = `student:${clientIp(req)}:${phoneNormalized}`;
  const accountKey = `student:${phoneNormalized}`;
  if ((await failureCount(ipKey)) >= IP_FAILURE_LIMIT || (await failureCount(accountKey)) >= ACCOUNT_FAILURE_LIMIT) {
    res.setHeader('Retry-After', String(Math.ceil(IP_FAILURE_WINDOW_MS / 1000)));
    return res.status(429).json({ message: 'Too many failed attempts. Please wait and try again.' });
  }

  const account = await StudentAccount.findOne({ phoneNormalized }).select('+password').populate('student');
  const matched = await bcrypt.compare(password, account?.password || DUMMY_HASH);

  // One identical response for: no account, wrong password, disabled account, locked account,
  // inactive student. The login form must not reveal which phone numbers have accounts.
  const allowed =
    account &&
    matched &&
    account.status === 'Active' &&
    !account.isLocked() &&
    account.student &&
    PORTAL_STUDENT_STATUSES.includes(account.student.status);

  if (!allowed) {
    await Promise.all([recordFailure(ipKey, IP_FAILURE_WINDOW_MS), recordFailure(accountKey, ACCOUNT_FAILURE_WINDOW_MS)]);
    return res.status(401).json({ message: LOGIN_FAILED_MESSAGE });
  }

  await clearFailures(ipKey);
  account.failedLoginAttempts = 0;
  account.lockedUntil = null;
  account.lastLoginAt = new Date();
  await account.save({ validateBeforeSave: false });

  res.json({
    token: signStudentToken(account),
    ...serializeStudentProfile(account.student, account)
  });
}

const PASSWORD_CHANGE_FAILURE_LIMIT = 5;
const PASSWORD_CHANGE_WINDOW_MS = 15 * 60 * 1000;

// POST /api/v1/student/auth/change-password
// Wrong "current password" answers use 400, not 401, because the portal treats 401 as "login expired".
export async function changeStudentPassword(req, res) {
  const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
  const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

  if (!currentPassword || !newPassword) return res.status(400).json({ message: 'Current and new password are required' });
  if (currentPassword.length > 200 || newPassword.length > 200) return res.status(400).json({ message: 'Password is too long' });

  const key = `pwchange:${req.studentAccount._id}`;
  if ((await failureCount(key)) >= PASSWORD_CHANGE_FAILURE_LIMIT) {
    res.setHeader('Retry-After', String(Math.ceil(PASSWORD_CHANGE_WINDOW_MS / 1000)));
    return res.status(429).json({ message: 'Too many wrong attempts. Please wait a few minutes and try again.' });
  }
  if (!isValidPasswordPolicy(newPassword)) {
    return res.status(400).json({ message: 'New password must be at least 8 characters and include a letter and a number' });
  }
  if (newPassword === currentPassword) {
    return res.status(400).json({ message: 'New password must be different from the current password' });
  }

  const account = await StudentAccount.findById(req.studentAccount._id).select('+password');
  if (!account || !(await bcrypt.compare(currentPassword, account.password))) {
    await recordFailure(key, PASSWORD_CHANGE_WINDOW_MS);
    return res.status(400).json({ message: 'Current password is incorrect' });
  }

  account.password = newPassword; // hashed by the model; also moves passwordChangedAt forward
  account.usingDefaultPassword = false;
  await account.save({ validateBeforeSave: false });
  await clearFailures(key);

  // Every older token stops working. This device gets a fresh one so the student stays signed in.
  res.json({
    message: 'Password changed. Other devices have been signed out.',
    token: signStudentToken({ _id: account._id, student: req.student, tokenVersion: account.tokenVersion })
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
