import { api } from './client.js';

const base = '/v1/admin/learning';

export function listLearningSubjects(filters = {}) {
  return api(`${base}/subjects${toQuery(filters)}`);
}

export function getLearningSubject(subjectId) {
  return api(`${base}/subjects/${encodeURIComponent(subjectId)}`);
}

export function createLearningSubject(payload) {
  return api(`${base}/subjects`, { method: 'POST', body: JSON.stringify(payload) });
}

export function updateLearningSubject(subjectId, payload) {
  return api(`${base}/subjects/${encodeURIComponent(subjectId)}`, { method: 'PATCH', body: JSON.stringify(payload) });
}

export function archiveLearningSubject(subjectId) {
  return api(`${base}/subjects/${encodeURIComponent(subjectId)}`, { method: 'DELETE' });
}

export function listLearningChapters(subjectId, filters = {}) {
  return api(`${base}/subjects/${encodeURIComponent(subjectId)}/chapters${toQuery(filters)}`);
}

export function getLearningChapter(chapterId) {
  return api(`${base}/chapters/${encodeURIComponent(chapterId)}`);
}

export function createLearningChapter(subjectId, payload) {
  return api(`${base}/subjects/${encodeURIComponent(subjectId)}/chapters`, { method: 'POST', body: JSON.stringify(payload) });
}

export function updateLearningChapter(chapterId, payload) {
  return api(`${base}/chapters/${encodeURIComponent(chapterId)}`, { method: 'PATCH', body: JSON.stringify(payload) });
}

export function archiveLearningChapter(chapterId) {
  return api(`${base}/chapters/${encodeURIComponent(chapterId)}`, { method: 'DELETE' });
}

export function listSharedNotes(chapterId, filters = {}) {
  return api(`${base}/chapters/${encodeURIComponent(chapterId)}/notes${toQuery(filters)}`);
}

export function getSharedNote(noteId) {
  return api(`${base}/shared-notes/${encodeURIComponent(noteId)}`);
}

export function createSharedNote(chapterId, payload) {
  return api(`${base}/chapters/${encodeURIComponent(chapterId)}/notes`, { method: 'POST', body: JSON.stringify(payload) });
}

export function updateSharedNote(noteId, payload) {
  return api(`${base}/shared-notes/${encodeURIComponent(noteId)}`, { method: 'PATCH', body: JSON.stringify(payload) });
}

export function archiveSharedNote(noteId) {
  return api(`${base}/shared-notes/${encodeURIComponent(noteId)}`, { method: 'DELETE' });
}

export function listSharedQuestions(chapterId, filters = {}) {
  return api(`${base}/chapters/${encodeURIComponent(chapterId)}/questions${toQuery(filters)}`);
}

export function getSharedQuestion(questionId) {
  return api(`${base}/shared-questions/${encodeURIComponent(questionId)}`);
}

export function createSharedQuestion(chapterId, payload) {
  return api(`${base}/chapters/${encodeURIComponent(chapterId)}/questions`, { method: 'POST', body: JSON.stringify(payload) });
}

export function updateSharedQuestion(questionId, payload) {
  return api(`${base}/shared-questions/${encodeURIComponent(questionId)}`, { method: 'PATCH', body: JSON.stringify(payload) });
}

export function archiveSharedQuestion(questionId) {
  return api(`${base}/shared-questions/${encodeURIComponent(questionId)}`, { method: 'DELETE' });
}

export function listCourseCurriculum(courseId, filters = {}) {
  return api(`${base}/courses/${encodeURIComponent(courseId)}/curriculum${toQuery(filters)}`);
}

export function getCourseCurriculum(curriculumId) {
  return api(`${base}/course-curricula/${encodeURIComponent(curriculumId)}`);
}

export function createCourseCurriculum(courseId, payload) {
  return api(`${base}/courses/${encodeURIComponent(courseId)}/curriculum`, { method: 'POST', body: JSON.stringify(payload) });
}

export function updateCourseCurriculum(curriculumId, payload) {
  return api(`${base}/course-curricula/${encodeURIComponent(curriculumId)}`, { method: 'PATCH', body: JSON.stringify(payload) });
}

export function archiveCourseCurriculum(curriculumId) {
  return api(`${base}/course-curricula/${encodeURIComponent(curriculumId)}`, { method: 'DELETE' });
}

function toQuery(filters) {
  const query = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') query.set(key, String(value));
  });
  const text = query.toString();
  return text ? `?${text}` : '';
}
