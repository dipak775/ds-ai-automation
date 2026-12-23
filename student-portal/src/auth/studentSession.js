const sessionKey = 'ds_student_portal_session';
const attemptKey = 'ds_student_portal_active_attempt';
const noticeKey = 'ds_student_portal_notice';
const authEventName = 'student-portal-auth-change';

export function getStudentToken() {
  return getStudentSession()?.token || '';
}

export function getStudentSession() {
  const raw = sessionStorage.getItem(sessionKey);
  if (!raw) return null;
  try {
    const session = JSON.parse(raw);
    if (!session?.token) return null;
    return session;
  } catch {
    clearStudentSession();
    return null;
  }
}

export function setStudentSession(session) {
  const safeSession = {
    token: session.token,
    student: session.student
      ? {
          id: session.student.id,
          name: session.student.name || '',
          phoneMasked: session.student.phoneMasked || '',
          email: session.student.email || '',
          status: session.student.status || ''
        }
      : null
  };
  sessionStorage.setItem(sessionKey, JSON.stringify(safeSession));
  notifyAuthChange();
}

// A normal logout wipes everything. When the login simply expired, keepAttempt keeps the exam answers
// so the student can sign in again and carry on.
export function clearStudentSession({ keepAttempt = false } = {}) {
  sessionStorage.removeItem(sessionKey);
  if (!keepAttempt) clearSavedAttempt();
  notifyAuthChange();
}

export function setLoginNotice(message) {
  sessionStorage.setItem(noticeKey, message);
}

export function setFlash(message) {
  sessionStorage.setItem('ds_student_portal_flash', message);
}

export function takeFlash() {
  const message = sessionStorage.getItem('ds_student_portal_flash') || '';
  sessionStorage.removeItem('ds_student_portal_flash');
  return message;
}

export function takeLoginNotice() {
  const message = sessionStorage.getItem(noticeKey) || '';
  sessionStorage.removeItem(noticeKey);
  return message;
}

export function getSavedAttempt() {
  const raw = sessionStorage.getItem(attemptKey);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    clearSavedAttempt();
    return null;
  }
}

export function saveAttemptState(state) {
  sessionStorage.setItem(attemptKey, JSON.stringify({
    attemptId: state.attemptId,
    courseId: state.courseId,
    subjectId: state.subjectId,
    chapterId: state.chapterId,
    courseTitle: state.courseTitle || '',
    subjectTitle: state.subjectTitle || '',
    chapterTitle: state.chapterTitle || '',
    // Kept only so attempts saved by older portal versions can still resume.
    moduleId: state.moduleId,
    answers: state.answers || {}
  }));
}

export function clearSavedAttempt() {
  sessionStorage.removeItem(attemptKey);
}

export function subscribeToStudentAuth(callback) {
  window.addEventListener(authEventName, callback);
  return () => window.removeEventListener(authEventName, callback);
}

function notifyAuthChange() {
  window.dispatchEvent(new Event(authEventName));
}
