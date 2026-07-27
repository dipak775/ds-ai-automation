import { api } from './client.js';

export function listModules(filters = {}) {
  return api(`/v1/admin/learning/modules${toQuery(filters)}`);
}

export function createModule(payload) {
  return api('/v1/admin/learning/modules', { method: 'POST', body: JSON.stringify(payload) });
}

export function updateModule(moduleId, payload) {
  return api(`/v1/admin/learning/modules/${moduleId}`, { method: 'PATCH', body: JSON.stringify(payload) });
}

export function archiveModule(moduleId) {
  return api(`/v1/admin/learning/modules/${moduleId}/archive`, { method: 'PATCH', body: JSON.stringify({}) });
}

export function listChapters(filters = {}) {
  return api(`/v1/admin/learning/chapters${toQuery(filters)}`);
}

export function createChapter(payload) {
  return api('/v1/admin/learning/chapters', { method: 'POST', body: JSON.stringify(payload) });
}

export function updateChapter(chapterId, payload) {
  return api(`/v1/admin/learning/chapters/${chapterId}`, { method: 'PATCH', body: JSON.stringify(payload) });
}

export function archiveChapter(chapterId) {
  return api(`/v1/admin/learning/chapters/${chapterId}/archive`, { method: 'PATCH', body: JSON.stringify({}) });
}

export function listNotes(filters = {}) {
  return api(`/v1/admin/learning/notes${toQuery(filters)}`);
}

export function createNote(payload) {
  return api('/v1/admin/learning/notes', { method: 'POST', body: JSON.stringify(payload) });
}

export function updateNote(noteId, payload) {
  return api(`/v1/admin/learning/notes/${noteId}`, { method: 'PATCH', body: JSON.stringify(payload) });
}

export function archiveNote(noteId) {
  return api(`/v1/admin/learning/notes/${noteId}/archive`, { method: 'PATCH', body: JSON.stringify({}) });
}

export function listQuestions(filters = {}) {
  return api(`/v1/admin/learning/questions${toQuery(filters)}`);
}

export function getQuestion(questionId) {
  return api(`/v1/admin/learning/questions/${questionId}`);
}

export function createQuestion(payload) {
  return api('/v1/admin/learning/questions', { method: 'POST', body: JSON.stringify(payload) });
}

export function updateQuestion(questionId, payload) {
  return api(`/v1/admin/learning/questions/${questionId}`, { method: 'PATCH', body: JSON.stringify(payload) });
}

export function archiveQuestion(questionId) {
  return api(`/v1/admin/learning/questions/${questionId}/archive`, { method: 'PATCH', body: JSON.stringify({}) });
}

function toQuery(filters) {
  const query = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') query.set(key, value);
  });
  const text = query.toString();
  return text ? `?${text}` : '';
}
