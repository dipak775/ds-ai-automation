const sessionKey = 'ds_student_portal_session';
const attemptKey = 'ds_student_portal_active_attempt';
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

export function clearStudentSession() {
  sessionStorage.removeItem(sessionKey);
  clearSavedAttempt();
  notifyAuthChange();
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
