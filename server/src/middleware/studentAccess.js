import mongoose from 'mongoose';
import { Course } from '../models/Course.js';
import { Enrollment } from '../models/Enrollment.js';

function isAccessWindowValid(enrollment, now = new Date()) {
  if (enrollment.accessStartDate && enrollment.accessStartDate > now) return false;
  if (enrollment.accessEndDate && enrollment.accessEndDate < now) return false;
  return true;
}

function forbidden(res, message = 'Course access not allowed') {
  return res.status(403).json({ message });
}

export function requireActiveEnrollment(paramName = 'courseId') {
  return async function activeEnrollment(req, res, next) {
    try {
      const courseId = req.params[paramName];

      if (!mongoose.Types.ObjectId.isValid(courseId)) {
        return res.status(400).json({ message: 'Invalid course id' });
      }

      const enrollment = await Enrollment.findOne({
        student: req.student._id,
        course: courseId
      });

      if (!enrollment || enrollment.status !== 'Active') return forbidden(res);
      if (!isAccessWindowValid(enrollment)) return forbidden(res, 'Course access window is not active');

      const course = await Course.findById(courseId).select('active status title name');
      if (!course || course.active === false || course.status !== 'Active') {
        return forbidden(res, 'Course is not active');
      }

      req.enrollment = enrollment;
      req.course = course;
      next();
    } catch (error) {
      return res.status(500).json({ message: 'Unable to verify course access' });
    }
  };
}

export function requireNotesAccess(paramName = 'courseId') {
  const activeEnrollment = requireActiveEnrollment(paramName);
  return function notesAccess(req, res, next) {
    return activeEnrollment(req, res, () => {
      if (!req.enrollment.notesEnabled) return forbidden(res, 'Notes access not enabled');
      next();
    });
  };
}

export function requireExamAccess(paramName = 'courseId') {
  const activeEnrollment = requireActiveEnrollment(paramName);
  return function examAccess(req, res, next) {
    return activeEnrollment(req, res, () => {
      if (!req.enrollment.examEnabled) return forbidden(res, 'Exam access not enabled');
      next();
    });
  };
}

export { isAccessWindowValid };
