import { randomInt } from 'node:crypto';
import { clearFailures } from '../middleware/rateLimiter.js';
import mongoose from 'mongoose';
import { Course } from '../models/Course.js';
import { Enrollment } from '../models/Enrollment.js';
import { Student } from '../models/Student.js';
import { StudentAccount } from '../models/StudentAccount.js';
import { escapeRegex } from '../utils/safeRegex.js';
import { buildDefaultPassword } from '../utils/defaultPassword.js';
import {
  isValidPasswordPolicy,
  normalizePhone,
  serializeAdminEnrollment,
  serializeAdminStudentAccount
} from '../utils/studentPortalSerializers.js';

function isObjectId(value) {
  return mongoose.Types.ObjectId.isValid(value);
}

function duplicateResponse(res) {
  return res.status(409).json({ message: 'A portal account or enrollment already exists for these details' });
}

function cleanReason(value) {
  return String(value || '').trim().slice(0, 500);
}

function getPagination(query) {
  const page = Math.max(Number.parseInt(query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(Number.parseInt(query.limit, 10) || 20, 1), 100);
  return { page, limit, skip: (page - 1) * limit };
}

function serializeStudentForSummary(student) {
  if (!student) return null;
  return {
    id: student._id,
    name: student.name || '',
    phone: student.phone || '',
    email: student.email || '',
    course: student.course || '',
    courseId: student.courseId || null,
    status: student.status || '',
    feeStatus: student.feeStatus || '',
    totalFee: student.totalFee || 0,
    paidAmount: student.paidAmount || 0
  };
}

export async function listPortalAccounts(req, res) {
  const { page, limit, skip } = getPagination(req.query);
  const filter = {};

  if (req.query.studentId) {
    if (!isObjectId(req.query.studentId)) return res.status(400).json({ message: 'Invalid studentId' });
    filter.student = req.query.studentId;
  }

  if (req.query.status) {
    if (!['Active', 'Disabled'].includes(req.query.status)) return res.status(400).json({ message: 'Invalid account status' });
    filter.status = req.query.status;
  }

  if (req.query.search) {
    const term = escapeRegex(req.query.search);
    if (term) {
      const students = await Student.find({
        $or: [
          { name: new RegExp(term, 'i') },
          { phone: new RegExp(term, 'i') }
        ]
      }).select('_id');
      filter.student = { $in: students.map((student) => student._id) };
    }
  }

  const [accounts, total] = await Promise.all([
    StudentAccount.find(filter)
      .populate('student', '_id name phone email course status feeStatus')
      .sort({ updatedAt: -1 })
      .skip(skip)
      .limit(limit),
    StudentAccount.countDocuments(filter)
  ]);

  res.json({
    accounts: accounts.map(serializeAdminStudentAccount),
    pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 }
  });
}

export async function getStudentPortalSummary(req, res) {
  if (!isObjectId(req.params.studentId)) return res.status(400).json({ message: 'Invalid student id' });

  const student = await Student.findById(req.params.studentId).select(
    '_id name phone email course courseId status feeStatus totalFee paidAmount'
  );
  if (!student) return res.status(404).json({ message: 'Student not found' });

  const [account, enrollments] = await Promise.all([
    StudentAccount.findOne({ student: student._id }).populate('student', '_id name phone email course status feeStatus'),
    Enrollment.find({ student: student._id })
      .populate('student', '_id name phone email course status feeStatus')
      .populate('course', 'title name duration category thumbnail thumbnailUrl status active')
      .sort({ updatedAt: -1 })
  ]);

  const totalFee = student.totalFee || 0;
  const paidAmount = student.paidAmount || 0;

  res.json({
    student: serializeStudentForSummary(student),
    account: account ? serializeAdminStudentAccount(account) : null,
    enrollments: enrollments.map(serializeAdminEnrollment),
    feeSummary: {
      totalFee,
      paidAmount,
      dueAmount: Math.max(totalFee - paidAmount, 0),
      feeStatus: student.feeStatus || 'Pending',
      authorizationNote: 'Payment status is informational only. Enrollment records control portal access.'
    },
    accessAuthority: 'Enrollment'
  });
}

export async function listEnrollments(req, res) {
  const { page, limit, skip } = getPagination(req.query);
  const filter = {};

  if (req.query.studentId) {
    if (!isObjectId(req.query.studentId)) return res.status(400).json({ message: 'Invalid studentId' });
    filter.student = req.query.studentId;
  }

  if (req.query.courseId) {
    if (!isObjectId(req.query.courseId)) return res.status(400).json({ message: 'Invalid courseId' });
    filter.course = req.query.courseId;
  }

  if (req.query.status) {
    if (!['Active', 'Suspended', 'Expired', 'Revoked'].includes(req.query.status)) {
      return res.status(400).json({ message: 'Invalid enrollment status' });
    }
    filter.status = req.query.status;
  }

  const [enrollments, total] = await Promise.all([
    Enrollment.find(filter)
      .populate('student', '_id name phone email course status feeStatus')
      .populate('course', 'title name duration category thumbnail thumbnailUrl status active')
      .sort({ updatedAt: -1 })
      .skip(skip)
      .limit(limit),
    Enrollment.countDocuments(filter)
  ]);

  res.json({
    enrollments: enrollments.map(serializeAdminEnrollment),
    pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 }
  });
}

export async function createOrActivatePortalAccount(req, res) {
  try {
    const { studentId, phone, initialPassword } = req.body || {};
    const useDefault = req.body?.useDefault === true;

    if (!isObjectId(studentId)) return res.status(400).json({ message: 'Valid studentId is required' });

    const phoneNormalized = normalizePhone(phone);
    if (!phoneNormalized) return res.status(400).json({ message: 'Valid phone number is required' });
    if (!useDefault && !isValidPasswordPolicy(initialPassword)) {
      return res.status(400).json({ message: 'Password must be at least 8 characters and include a letter and a number' });
    }

    const student = await Student.findById(studentId);
    if (!student) return res.status(404).json({ message: 'Student not found' });
    const password = useDefault ? buildDefaultPassword(student.name, phoneNormalized) : initialPassword;

    const accountForPhone = await StudentAccount.findOne({ phoneNormalized });
    if (accountForPhone && String(accountForPhone.student) !== String(student._id)) {
      return res.status(409).json({ message: 'Phone is already assigned to another portal account' });
    }

    let account = await StudentAccount.findOne({ student: student._id }).select('+password');

    if (!account) {
      account = await StudentAccount.create({
        student: student._id,
        phoneNormalized,
        password,
        status: 'Active',
        usingDefaultPassword: useDefault
      });
    } else if (account.status === 'Disabled' || account.usingDefaultPassword) {
      // Disabled accounts are reactivated, and a login still on its starting password can be given a chosen one.
      account.phoneNormalized = phoneNormalized;
      account.password = password;
      account.usingDefaultPassword = useDefault;
      account.status = 'Active';
      account.failedLoginAttempts = 0;
      account.lockedUntil = null;
      await account.save();
    } else {
      return res.status(409).json({ message: 'Student already has an active portal account' });
    }

    const populated = await StudentAccount.findById(account._id).populate('student', 'name phone email course feeStatus');
    res.status(account.createdAt?.getTime?.() === account.updatedAt?.getTime?.() ? 201 : 200).json({
      account: serializeAdminStudentAccount(populated),
      // Only for the default password, so the admin can tell the student. Admin-only response.
      password: useDefault ? password : undefined
    });
  } catch (error) {
    if (error?.code === 11000) return duplicateResponse(res);
    res.status(500).json({ message: 'Unable to create portal account' });
  }
}

const TEMP_LETTERS = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ';
const TEMP_DIGITS = '23456789';

// 10 characters, always at least one letter and one number, no look-alike characters (0/O, 1/l/I).
export function generateTemporaryPassword() {
  const pick = (chars) => chars[randomInt(chars.length)];
  const chars = [pick(TEMP_LETTERS), pick(TEMP_DIGITS)];
  while (chars.length < 10) chars.push(pick(TEMP_LETTERS + TEMP_DIGITS));
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

// POST /portal-accounts/:studentId/reset-password
// Without a body, a temporary password is generated and returned ONCE for the admin to pass on.
export async function resetPortalPassword(req, res) {
  if (!isObjectId(req.params.studentId)) return res.status(400).json({ message: 'Invalid student id' });

  const account = await StudentAccount.findOne({ student: req.params.studentId }).select('+password');
  if (!account) return res.status(404).json({ message: 'Portal account not found' });
  if (account.status !== 'Active') {
    return res.status(409).json({ message: 'This account is disabled. Use Create / Activate Account to give it a new password.' });
  }

  const useDefault = req.body?.useDefault === true;
  const requested = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
  const generated = !requested && !useDefault;
  let password;
  if (useDefault) {
    const student = await Student.findById(account.student).select('name');
    password = buildDefaultPassword(student?.name, account.phoneNormalized);
  } else {
    password = generated ? generateTemporaryPassword() : requested;
  }
  if (!generated && !useDefault && !isValidPasswordPolicy(password)) {
    return res.status(400).json({ message: 'Password must be at least 8 characters and include a letter and a number' });
  }

  account.password = password;
  account.usingDefaultPassword = useDefault;
  account.failedLoginAttempts = 0;
  account.lockedUntil = null;
  await account.save({ validateBeforeSave: false });
  await clearFailures(`student:${account.phoneNormalized}`);

  res.setHeader('Cache-Control', 'no-store');
  res.json({ generated, isDefault: useDefault, password: generated || useDefault ? password : undefined, passwordChangedAt: account.passwordChangedAt });
}

export async function disablePortalAccount(req, res) {
  if (!isObjectId(req.params.studentId)) return res.status(400).json({ message: 'Invalid student id' });

  const account = await StudentAccount.findOne({ student: req.params.studentId });
  if (!account) return res.status(404).json({ message: 'Portal account not found' });

  account.status = 'Disabled';
  account.lockedUntil = null;
  await account.save({ validateBeforeSave: false });

  const populated = await StudentAccount.findById(account._id).populate('student', 'name phone email course feeStatus');
  res.json({ account: serializeAdminStudentAccount(populated) });
}

export async function grantEnrollment(req, res) {
  try {
    const {
      studentId,
      courseId,
      status = 'Active',
      notesEnabled,
      examEnabled,
      accessStartDate,
      accessEndDate
    } = req.body || {};

    if (!isObjectId(studentId) || !isObjectId(courseId)) {
      return res.status(400).json({ message: 'Valid studentId and courseId are required' });
    }

    if (!['Active', 'Suspended', 'Expired', 'Revoked'].includes(status)) {
      return res.status(400).json({ message: 'Invalid enrollment status' });
    }

    if (notesEnabled !== undefined && typeof notesEnabled !== 'boolean') {
      return res.status(400).json({ message: 'notesEnabled must be a boolean' });
    }

    if (examEnabled !== undefined && typeof examEnabled !== 'boolean') {
      return res.status(400).json({ message: 'examEnabled must be a boolean' });
    }

    const [student, course] = await Promise.all([
      Student.findById(studentId),
      Course.findById(courseId)
    ]);

    if (!student) return res.status(404).json({ message: 'Student not found' });
    if (!course) return res.status(404).json({ message: 'Course not found' });

    if (accessStartDate && Number.isNaN(new Date(accessStartDate).getTime())) {
      return res.status(400).json({ message: 'Invalid accessStartDate' });
    }

    if (accessEndDate && Number.isNaN(new Date(accessEndDate).getTime())) {
      return res.status(400).json({ message: 'Invalid accessEndDate' });
    }

    if (accessStartDate && accessEndDate && new Date(accessEndDate) <= new Date(accessStartDate)) {
      return res.status(400).json({ message: 'accessEndDate must be after accessStartDate' });
    }

    let enrollment = await Enrollment.findOne({ student: student._id, course: course._id });

    const payload = {
      status,
      grantedBy: req.user._id,
      grantedAt: new Date(),
      revokedBy: undefined,
      revokedAt: undefined,
      revokeReason: ''
    };

    if (notesEnabled !== undefined) payload.notesEnabled = notesEnabled;
    else if (!enrollment) payload.notesEnabled = true;

    if (examEnabled !== undefined) payload.examEnabled = examEnabled;
    else if (!enrollment) payload.examEnabled = true;

    if (accessStartDate !== undefined) payload.accessStartDate = accessStartDate || undefined;
    if (accessEndDate !== undefined) payload.accessEndDate = accessEndDate || undefined;

    if (enrollment) {
      Object.assign(enrollment, payload);
      await enrollment.save();
    } else {
      enrollment = await Enrollment.create({
        student: student._id,
        course: course._id,
        ...payload
      });
    }

    const populated = await Enrollment.findById(enrollment._id)
      .populate('student', 'name phone email course feeStatus')
      .populate('course', 'title name duration category thumbnail thumbnailUrl status active');

    res.status(enrollment.createdAt?.getTime?.() === enrollment.updatedAt?.getTime?.() ? 201 : 200).json({
      enrollment: serializeAdminEnrollment(populated)
    });
  } catch (error) {
    if (error?.code === 11000) return duplicateResponse(res);
    res.status(500).json({ message: 'Unable to grant enrollment' });
  }
}

export async function revokeEnrollment(req, res) {
  if (!isObjectId(req.params.enrollmentId)) return res.status(400).json({ message: 'Invalid enrollment id' });

  const enrollment = await Enrollment.findById(req.params.enrollmentId);
  if (!enrollment) return res.status(404).json({ message: 'Enrollment not found' });

  enrollment.status = 'Revoked';
  enrollment.revokedBy = req.user._id;
  enrollment.revokedAt = new Date();
  enrollment.revokeReason = cleanReason(req.body?.revokeReason);
  await enrollment.save();

  const populated = await Enrollment.findById(enrollment._id)
    .populate('student', 'name phone email course feeStatus')
    .populate('course', 'title name duration category thumbnail thumbnailUrl status active');

  res.json({ enrollment: serializeAdminEnrollment(populated) });
}
