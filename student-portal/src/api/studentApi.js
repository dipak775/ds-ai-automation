import { clearStudentSession, getStudentToken, setStudentSession } from '../auth/studentSession.js';

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api/v1/student';

export async function loginStudent(credentials) {
  const data = await request('/auth/login', {
    method: 'POST',
    body: {
      phone: normalizePhone(credentials.phone),
      password: credentials.password
    },
    auth: false
  });
  setStudentSession({ token: data.token, student: data.student });
  return data;
}

export function getProfile() {
  return request('/profile');
}

export function getMyCourses() {
  return request('/courses');
}

export function getCourseModules(courseId) {
  return request(`/courses/${encodeURIComponent(courseId)}/modules`);
}

export function getModuleChapters(courseId, moduleId) {
  return request(`/courses/${encodeURIComponent(courseId)}/modules/${encodeURIComponent(moduleId)}/chapters`);
}

export function getChapterNotes(courseId, moduleId, chapterId) {
  return request(`/courses/${encodeURIComponent(courseId)}/modules/${encodeURIComponent(moduleId)}/chapters/${encodeURIComponent(chapterId)}/notes`);
}

export function getNote(courseId, moduleId, chapterId, noteId) {
  return request(`/courses/${encodeURIComponent(courseId)}/modules/${encodeURIComponent(moduleId)}/chapters/${encodeURIComponent(chapterId)}/notes/${encodeURIComponent(noteId)}`);
}

export function getSharedCurriculumCourses() {
  return request('/shared-curriculum/courses');
}

export function getSharedCurriculumCourse(courseId) {
  return request(`/shared-curriculum/courses/${encodeURIComponent(courseId)}`);
}

export function getSharedCurriculumSubjects(courseId) {
  return request(`/shared-curriculum/courses/${encodeURIComponent(courseId)}/subjects`);
}

export function getSharedCurriculumSubjectChapters(courseId, subjectId) {
  return request(`/shared-curriculum/courses/${encodeURIComponent(courseId)}/subjects/${encodeURIComponent(subjectId)}/chapters`);
}

export function getSharedCurriculumChapter(chapterId) {
  return request(`/shared-curriculum/chapters/${encodeURIComponent(chapterId)}`);
}

export function getSharedCurriculumChapterNotes(chapterId, filters = {}) {
  return request(`/shared-curriculum/chapters/${encodeURIComponent(chapterId)}/notes${toQuery(filters, ['page', 'limit', 'search', 'sortBy', 'sortOrder'])}`);
}

export function getSharedCurriculumNote(noteId) {
  return request(`/shared-curriculum/notes/${encodeURIComponent(noteId)}`);
}

export function getSharedCurriculumChapterQuestions(chapterId, filters = {}) {
  return request(`/shared-curriculum/chapters/${encodeURIComponent(chapterId)}/questions${toQuery(filters, ['page', 'limit', 'search', 'questionType', 'difficulty', 'tags', 'sortBy', 'sortOrder'])}`);
}

export function getSharedCurriculumQuestion(questionId) {
  return request(`/shared-curriculum/questions/${encodeURIComponent(questionId)}`);
}

export function startExam(payload) {
  return request('/exams/start', {
    method: 'POST',
    body: {
      courseId: payload.courseId,
      moduleId: payload.moduleId,
      chapterId: payload.chapterId,
      questionCount: payload.questionCount
    }
  });
}

export function getExamAttemptStatus(attemptId) {
  return request(`/exams/${encodeURIComponent(attemptId)}/status`);
}

export function getExamAttemptQuestions(attemptId) {
  return request(`/exams/${encodeURIComponent(attemptId)}/questions`);
}

export function submitExam(attemptId, answers) {
  return request(`/exams/${encodeURIComponent(attemptId)}/submit`, {
    method: 'POST',
    body: {
      answers: answers.map((answer) => ({
        questionId: answer.questionId,
        selectedOption: answer.selectedOption
      }))
    }
  });
}

export function getMyResults(filters = {}) {
  const query = new URLSearchParams();
  const limit = Math.min(Math.max(Number(filters.limit) || 20, 1), 100);
  query.set('limit', String(limit));
  return request(`/results?${query.toString()}`);
}

export function getMyResult(resultId) {
  return request(`/results/${encodeURIComponent(resultId)}`);
}

export function normalizePhone(value) {
  return String(value || '').replace(/\D/g, '').slice(-10);
}

function toQuery(filters, allowedKeys) {
  const query = new URLSearchParams();
  for (const key of allowedKeys) {
    const value = filters[key];
    if (value !== undefined && value !== null && value !== '') query.set(key, String(value));
  }
  const text = query.toString();
  return text ? `?${text}` : '';
}

async function request(path, options = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const token = getStudentToken();

  if (options.auth !== false && token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${apiBaseUrl}${path}`, {
    method: options.method || 'GET',
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined
  });

  const data = await response.json().catch(() => ({}));

  if (response.status === 401) {
    clearStudentSession();
    throw new StudentApiError(data.message || 'Login expired. Please sign in again.', 401, data);
  }

  if (!response.ok) {
    throw new StudentApiError(data.message || 'Request failed', response.status, data);
  }

  return data;
}

export class StudentApiError extends Error {
  constructor(message, status, data = {}) {
    super(message);
    this.name = 'StudentApiError';
    this.status = status;
    this.data = data;
    this.attemptId = data.attemptId;
  }
}
