import jwt from 'jsonwebtoken';
import { StudentAccount } from '../models/StudentAccount.js';
import { PORTAL_STUDENT_STATUSES } from '../utils/studentStatus.js';

function unauthorized(res, message = 'Student authentication required') {
  return res.status(401).json({ message });
}

export async function studentAuth(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;

    if (!token) return unauthorized(res);

    const decoded = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });

    if (decoded.tokenType !== 'student' || decoded.role !== 'student' || !decoded.sub) {
      return unauthorized(res, 'Invalid student token');
    }

    const account = await StudentAccount.findById(decoded.sub).populate('student');

    if (!account || !account.student) return unauthorized(res, 'Student account not found');
    if (account.status !== 'Active') return res.status(403).json({ message: 'Student account disabled' });
    // A password change or admin reset signs out every older token (other phones, shared PCs).
    if ((decoded.tv || 0) !== (account.tokenVersion || 0)) {
      return unauthorized(res, 'Your password was changed. Please sign in again.');
    }
    if (account.isLocked()) return res.status(403).json({ message: 'Student account locked' });
    if (String(account.student._id) !== String(decoded.studentId)) return unauthorized(res, 'Invalid student token');
    if (account.student.status && !PORTAL_STUDENT_STATUSES.includes(account.student.status)) {
      return res.status(403).json({ message: 'Student is not active' });
    }

    // Until the starting password (easy to guess from name and phone) is replaced, only allow
    // reading the profile and changing the password.
    const allowedBeforeChange = ['/profile', '/auth/change-password'];
    if (account.usingDefaultPassword && !allowedBeforeChange.includes(req.path.replace(/\/+$/, ''))) {
      return res.status(403).json({ code: 'PASSWORD_CHANGE_REQUIRED', message: 'Please change your password first.' });
    }

    req.studentAccount = account;
    req.student = account.student;
    next();
  } catch (error) {
    return unauthorized(res, 'Invalid or expired student token');
  }
}
