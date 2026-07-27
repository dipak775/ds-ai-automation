import mongoose from 'mongoose';
import { Result } from '../models/Result.js';
import { serializeAdminResult } from '../utils/studentPortalSerializers.js';

function isObjectId(value) {
  return mongoose.Types.ObjectId.isValid(value);
}

export async function listResultsForAdmin(req, res) {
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
    if (!['Passed', 'Failed'].includes(req.query.status)) return res.status(400).json({ message: 'Invalid result status' });
    filter.status = req.query.status;
  }

  const page = Math.max(Number(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 100);
  const skip = (page - 1) * limit;

  const [results, total] = await Promise.all([
    Result.find(filter)
      .populate('student', 'name phone email')
      .populate('course', 'title name duration category status active')
      .populate({
        path: 'examAttempt',
        select: 'module chapter status startedAt expiresAt submittedAt questionIds',
        populate: [
          { path: 'module', select: 'title' },
          { path: 'chapter', select: 'title' }
        ]
      })
      .sort({ submittedAt: -1 })
      .skip(skip)
      .limit(limit),
    Result.countDocuments(filter)
  ]);

  res.json({
    results: results.map(serializeAdminResult),
    pagination: {
      page,
      limit,
      total,
      pages: Math.max(Math.ceil(total / limit), 1)
    }
  });
}

export async function getResultForAdmin(req, res) {
  if (!isObjectId(req.params.resultId)) return res.status(400).json({ message: 'Invalid result id' });

  const result = await Result.findById(req.params.resultId)
    .populate('student', 'name phone email')
    .populate('course', 'title name duration category status active')
    .populate({
      path: 'examAttempt',
      select: 'module chapter status startedAt expiresAt submittedAt questionIds',
      populate: [
        { path: 'module', select: 'title' },
        { path: 'chapter', select: 'title' }
      ]
    });

  if (!result) return res.status(404).json({ message: 'Result not found' });
  res.json({ result: serializeAdminResult(result) });
}
