import { clearStudentSession, getStudentSession, getStudentToken, getSavedAttempt, setFlash, setLoginNotice, setStudentSession } from '../auth/studentSession.js';

const apiBaseUrl = String(import.meta.env.VITE_API_BASE_URL || '/api/v1/student').replace(/\/+$/, '');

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

export async function changePassword({ currentPassword, newPassword }) {
  const data = await request('/auth/change-password', { method: 'POST', body: { currentPassword, newPassword } });
  // The server signed every older token out, so keep this device logged in with the fresh one.
  setFlash(data.message || 'Password changed.');
  setStudentSession({ token: data.token, student: getStudentSession()?.student });
  return data;
}

export function getProfile() {
  return request('/profile');
}

export function getMyCourses() {
  return request('/courses');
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

export function getCourseChapterContent(courseId, subjectId, chapterId) {
  return request(`/learning/courses/${encodeURIComponent(courseId)}/subjects/${encodeURIComponent(subjectId)}/chapters/${encodeURIComponent(chapterId)}/content`);
}

export function startExam(payload) {
  return request('/exams/start', {
    method: 'POST',
    body: {
      courseId: payload.courseId,
      subjectId: payload.subjectId,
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

export function getMyInsights() {
  return request('/insights');
}

export function askTutor(courseId, payload) {
  return request(`/tutor/courses/${encodeURIComponent(courseId)}/ask`, {
    method: 'POST',
    body: {
      question: payload.question,
      subjectId: payload.subjectId || undefined,
      chapterId: payload.chapterId || undefined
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

  const body = await response.json().catch(() => null);
  const data = body || {};

  if (response.status === 401) {
    // A wrong password at the login form is not an expired session. Otherwise the login ran out
    // (or the password changed): go back to the login page but keep any exam answers.
    if (options.auth !== false) {
      setLoginNotice(getSavedAttempt()
        ? 'Your login expired. Sign in again and your exam will continue with your saved answers.'
        : 'Your login expired. Please sign in again.');
      clearStudentSession({ keepAttempt: true });
    }
    throw new StudentApiError(data.message || 'Login expired. Please sign in again.', 401, data);
  }

  if (!response.ok) {
    throw new StudentApiError(data.message || 'Request failed', response.status, data);
  }

  // A wrong API address can answer 200 with a web page. That is a failure, not a success.
  if (!body || typeof body !== 'object') {
    throw new StudentApiError('The server did not send a valid reply. Please try again, or contact the Institute.', response.status);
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
