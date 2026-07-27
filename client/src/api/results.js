import { api } from './client.js';

const objectIdPattern = /^[a-f\d]{24}$/i;
const validStatuses = new Set(['Passed', 'Failed']);

export function listResults(filters = {}) {
  const query = new URLSearchParams();

  if (isObjectId(filters.studentId)) query.set('studentId', filters.studentId);
  if (isObjectId(filters.courseId)) query.set('courseId', filters.courseId);
  if (validStatuses.has(filters.status)) query.set('status', filters.status);

  const page = Math.max(Number(filters.page) || 1, 1);
  const limit = Math.min(Math.max(Number(filters.limit) || 20, 1), 100);
  query.set('page', String(page));
  query.set('limit', String(limit));

  return api(`/v1/admin/results?${query.toString()}`);
}

export function getResult(resultId) {
  if (!isObjectId(resultId)) throw new Error('Invalid result id');
  return api(`/v1/admin/results/${resultId}`);
}

function isObjectId(value) {
  return typeof value === 'string' && objectIdPattern.test(value);
}
