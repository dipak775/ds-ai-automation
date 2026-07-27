import React, { useEffect, useMemo, useState } from 'react';
import { getExamAttemptQuestions, getExamAttemptStatus, getMyCourses, getProfile } from './api/studentApi.js';
import { clearSavedAttempt, clearStudentSession, getSavedAttempt, getStudentSession, subscribeToStudentAuth } from './auth/studentSession.js';
import AppShell from './components/AppShell.jsx';
import StateBlock from './components/StateBlock.jsx';
import Chapters from './pages/Chapters.jsx';
import Courses from './pages/Courses.jsx';
import Dashboard from './pages/Dashboard.jsx';
import ActiveExam from './pages/ActiveExam.jsx';
import ExamInstructions from './pages/ExamInstructions.jsx';
import ExamResultSummary from './pages/ExamResultSummary.jsx';
import Login from './pages/Login.jsx';
import Modules from './pages/Modules.jsx';
import NoteDetail from './pages/NoteDetail.jsx';
import Notes from './pages/Notes.jsx';
import Profile from './pages/Profile.jsx';
import ResultDetail from './pages/ResultDetail.jsx';
import Results from './pages/Results.jsx';
import SharedCurriculumChapter from './pages/SharedCurriculumChapter.jsx';
import SharedCurriculumCourse from './pages/SharedCurriculumCourse.jsx';
import SharedCurriculumCourses from './pages/SharedCurriculumCourses.jsx';
import SharedCurriculumNoteDetail from './pages/SharedCurriculumNoteDetail.jsx';
import SharedCurriculumNotes from './pages/SharedCurriculumNotes.jsx';
import SharedCurriculumQuestionDetail from './pages/SharedCurriculumQuestionDetail.jsx';
import SharedCurriculumQuestions from './pages/SharedCurriculumQuestions.jsx';
import SharedCurriculumSubject from './pages/SharedCurriculumSubject.jsx';

export default function App() {
  const [session, setSession] = useState(getStudentSession());
  const [profile, setProfile] = useState(null);
  const [courses, setCourses] = useState([]);
  const [route, setRoute] = useState(parseHash());
  const [loading, setLoading] = useState({ auth: true, courses: false });
  const [error, setError] = useState('');
  const [activeExam, setActiveExam] = useState(null);
  const [submittedResult, setSubmittedResult] = useState(null);
  const [expiredMessage, setExpiredMessage] = useState('');
  const [pendingNavigation, setPendingNavigation] = useState(null);

  useEffect(() => {
    const unsubscribe = subscribeToStudentAuth(() => {
      const nextSession = getStudentSession();
      setSession(nextSession);
      if (!nextSession) {
        setProfile(null);
        setCourses([]);
        setRoute({ view: 'login', params: {} });
        window.location.hash = '#/login';
      }
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    function syncRoute() {
      setRoute(parseHash());
    }
    window.addEventListener('hashchange', syncRoute);
    if (!window.location.hash) window.location.hash = session ? '#/dashboard' : '#/login';
    return () => window.removeEventListener('hashchange', syncRoute);
  }, [session]);

  useEffect(() => {
    if (!session?.token) {
      setLoading((current) => ({ ...current, auth: false }));
      return;
    }
    let active = true;
    async function loadInitialData() {
      setLoading({ auth: true, courses: true });
      setError('');
      try {
        const [profileData, courseData] = await Promise.all([getProfile(), getMyCourses()]);
        if (!active) return;
        const courseRows = Array.isArray(courseData.courses) ? courseData.courses : [];
        setProfile(profileData);
        setCourses(courseRows);
        await tryResumeAttempt(courseRows, active);
        if (route.view === 'login') navigate('dashboard');
      } catch (err) {
        if (active) setError(err.message);
      } finally {
        if (active) setLoading({ auth: false, courses: false });
      }
    }
    loadInitialData();
    return () => {
      active = false;
    };
  }, [session?.token]);

  const selected = useMemo(() => resolveSelection(route, courses), [route, courses]);

  function navigate(view, params = {}) {
    if (activeExam && route.view === 'active-exam') {
      const leaving = view !== 'active-exam';
      if (leaving) {
        setPendingNavigation({ view, params });
        return;
      }
    }
    window.location.hash = routeToHash(view, params);
  }

  function confirmPendingNavigation() {
    if (!pendingNavigation) return;
    const next = pendingNavigation;
    setPendingNavigation(null);
    window.location.hash = routeToHash(next.view, next.params);
  }

  function handleLogin(data) {
    setSession(getStudentSession());
    setProfile({ student: data.student, account: data.account });
    navigate('dashboard');
  }

  function handleLogout() {
    clearStudentSession();
  }

  async function tryResumeAttempt(courseRows, activeFlag = true) {
    const saved = getSavedAttempt();
    if (!saved?.attemptId) return;
    try {
      const statusData = await getExamAttemptStatus(saved.attemptId);
      if (!activeFlag || statusData.attempt?.status !== 'InProgress') {
        clearSavedAttempt();
        return;
      }
      const questionsData = await getExamAttemptQuestions(saved.attemptId);
      const context = contextFromSavedAttempt(saved, courseRows);
      setActiveExam({
        attempt: questionsData,
        context,
        restoredAnswers: saved.answers || {}
      });
      window.location.hash = `#/exams/${encodeURIComponent(saved.attemptId)}`;
    } catch {
      clearSavedAttempt();
    }
  }

  if (!session?.token || route.view === 'login') {
    return <Login onLogin={handleLogin} />;
  }

  if (loading.auth) {
    return <StateBlock title="Checking your session..." text="Please wait while the portal verifies your login." />;
  }

  return (
    <AppShell route={route} student={profile?.student || session.student} onNavigate={navigate} onLogout={handleLogout}>
      {error ? <div className="form-error">{error}</div> : null}
      {pendingNavigation ? (
        <section className="inline-confirm" role="dialog" aria-label="Leave active exam">
          <div>
            <strong>An exam is in progress.</strong>
            <p>Leaving this screen will keep the attempt active until submitted or expired.</p>
          </div>
          <div className="action-row">
            <button type="button" className="secondary-action" onClick={() => setPendingNavigation(null)}>Stay</button>
            <button type="button" className="primary-action compact" onClick={confirmPendingNavigation}>Leave Exam View</button>
          </div>
        </section>
      ) : null}
      {renderRoute(route, selected, {
        profile,
        courses,
        coursesLoading: loading.courses,
        navigate,
        openCourse: (enrollment) => navigate('modules', { course: enrollment.course }),
        openModule: (module) => navigate('chapters', { course: selected.course, module }),
        openChapter: (chapter) => navigate('notes', { course: selected.course, module: selected.module, chapter }),
        openNote: (note) => navigate('note', { course: selected.course, module: selected.module, chapter: selected.chapter, note }),
        startExam: (chapter) => navigate('exam-instructions', { course: selected.course, module: selected.module, chapter }),
        setActiveExam: (attempt, context) => {
          setSubmittedResult(null);
          setExpiredMessage('');
          setActiveExam({ attempt, context, restoredAnswers: {} });
          window.location.hash = `#/exams/${encodeURIComponent(attempt.attemptId)}`;
        },
        activeExam,
        submittedResult,
        expiredMessage,
        onExamSubmitted: (result) => {
          setActiveExam(null);
          setSubmittedResult(result);
          setExpiredMessage('');
          window.location.hash = '#/exam-submitted';
        },
        onExamExpired: (message) => {
          setActiveExam(null);
          setSubmittedResult(null);
          setExpiredMessage(message || 'Exam attempt has expired.');
          window.location.hash = '#/exam-submitted';
        }
      })}
    </AppShell>
  );
}

function renderRoute(route, selected, context) {
  if (route.view === 'profile') return <Profile profile={context.profile} loading={context.coursesLoading} />;
  if (route.view === 'results') return <Results onNavigate={context.navigate} />;
  if (route.view === 'result') return <ResultDetail resultSummary={selected.result} resultId={route.params.resultId} onNavigate={context.navigate} />;
  if (route.view === 'shared-curriculum') return <SharedCurriculumCourses onNavigate={context.navigate} />;
  if (route.view === 'shared-course' && route.params.courseId) {
    return <SharedCurriculumCourse courseId={route.params.courseId} onNavigate={context.navigate} />;
  }
  if (route.view === 'shared-subject' && route.params.courseId && route.params.subjectId) {
    return <SharedCurriculumSubject courseId={route.params.courseId} subjectId={route.params.subjectId} onNavigate={context.navigate} />;
  }
  if (route.view === 'shared-chapter' && route.params.chapterId) {
    return <SharedCurriculumChapter chapterId={route.params.chapterId} onNavigate={context.navigate} />;
  }
  if (route.view === 'shared-notes' && route.params.chapterId) {
    return <SharedCurriculumNotes chapterId={route.params.chapterId} onNavigate={context.navigate} />;
  }
  if (route.view === 'shared-note' && route.params.noteId) {
    return <SharedCurriculumNoteDetail noteId={route.params.noteId} onNavigate={context.navigate} />;
  }
  if (route.view === 'shared-questions' && route.params.chapterId) {
    return <SharedCurriculumQuestions chapterId={route.params.chapterId} onNavigate={context.navigate} />;
  }
  if (route.view === 'shared-question' && route.params.questionId) {
    return <SharedCurriculumQuestionDetail questionId={route.params.questionId} onNavigate={context.navigate} />;
  }
  if (route.view === 'courses') return <Courses courses={context.courses} loading={context.coursesLoading} onOpenCourse={context.openCourse} />;
  if (route.view === 'modules' && selected.course) {
    return <Modules course={selected.course} onNavigate={context.navigate} onOpenModule={context.openModule} />;
  }
  if (route.view === 'chapters' && selected.course && selected.module) {
    return <Chapters course={selected.course} module={selected.module} enrollment={selected.enrollment} onNavigate={context.navigate} onOpenChapter={context.openChapter} onStartExam={context.startExam} />;
  }
  if (route.view === 'notes' && selected.course && selected.module && selected.chapter) {
    return <Notes course={selected.course} module={selected.module} chapter={selected.chapter} onNavigate={context.navigate} onOpenNote={context.openNote} />;
  }
  if (route.view === 'note' && selected.course && selected.module && selected.chapter && selected.note) {
    return <NoteDetail course={selected.course} module={selected.module} chapter={selected.chapter} noteSummary={selected.note} onNavigate={context.navigate} />;
  }
  if (route.view === 'exam-instructions' && selected.course && selected.module && selected.chapter) {
    return <ExamInstructions course={selected.course} module={selected.module} chapter={selected.chapter} onNavigate={context.navigate} onExamReady={context.setActiveExam} />;
  }
  if (route.view === 'active-exam' && context.activeExam) {
    return <ActiveExam attempt={context.activeExam.attempt} context={context.activeExam.context} restoredAnswers={context.activeExam.restoredAnswers} onSubmitted={context.onExamSubmitted} onExpired={context.onExamExpired} onNavigate={context.navigate} />;
  }
  if (route.view === 'exam-submitted') {
    return <ExamResultSummary result={context.submittedResult} expiredMessage={context.expiredMessage} onNavigate={context.navigate} />;
  }
  return <Dashboard profile={context.profile} courses={context.courses} loading={context.coursesLoading} onNavigate={context.navigate} />;
}

function resolveSelection(route, courses) {
  const courseId = route.params.courseId;
  const enrollment = courses.find((item) => item.course?.id === courseId);
  const course = enrollment?.course || (courseId ? { id: courseId, title: 'Course' } : null);
  const module = route.params.moduleId ? { id: route.params.moduleId, title: 'Module' } : null;
  const chapter = route.params.chapterId ? { id: route.params.chapterId, title: 'Chapter' } : null;
  const note = route.params.noteId ? { id: route.params.noteId, title: 'Note' } : null;
  const result = route.params.resultId ? { id: route.params.resultId } : null;
  return { enrollment, course, module, chapter, note, result };
}

function parseHash() {
  const parts = window.location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  if (parts[0] === 'login') return { view: 'login', params: {} };
  if (parts[0] === 'profile') return { view: 'profile', params: {} };
  if (parts[0] === 'results' && parts.length === 1) return { view: 'results', params: {} };
  if (parts[0] === 'results' && parts.length === 2) return { view: 'result', params: { resultId: decodeURIComponent(parts[1]) } };
  if (parts[0] === 'exams' && parts.length === 2) return { view: 'active-exam', params: { attemptId: decodeURIComponent(parts[1]) } };
  if (parts[0] === 'exam-submitted') return { view: 'exam-submitted', params: {} };
  if (parts[0] === 'shared-curriculum' && parts.length === 1) return { view: 'shared-curriculum', params: {} };
  if (parts[0] === 'shared-curriculum' && parts[1] === 'courses' && parts.length === 3) {
    return { view: 'shared-course', params: { courseId: decodeURIComponent(parts[2]) } };
  }
  if (parts[0] === 'shared-curriculum' && parts[1] === 'courses' && parts[3] === 'subjects' && parts.length === 5) {
    return { view: 'shared-subject', params: { courseId: decodeURIComponent(parts[2]), subjectId: decodeURIComponent(parts[4]) } };
  }
  if (parts[0] === 'shared-curriculum' && parts[1] === 'chapters' && parts.length === 3) {
    return { view: 'shared-chapter', params: { chapterId: decodeURIComponent(parts[2]) } };
  }
  if (parts[0] === 'shared-curriculum' && parts[1] === 'chapters' && parts[3] === 'notes' && parts.length === 4) {
    return { view: 'shared-notes', params: { chapterId: decodeURIComponent(parts[2]) } };
  }
  if (parts[0] === 'shared-curriculum' && parts[1] === 'notes' && parts.length === 3) {
    return { view: 'shared-note', params: { noteId: decodeURIComponent(parts[2]) } };
  }
  if (parts[0] === 'shared-curriculum' && parts[1] === 'chapters' && parts[3] === 'questions' && parts.length === 4) {
    return { view: 'shared-questions', params: { chapterId: decodeURIComponent(parts[2]) } };
  }
  if (parts[0] === 'shared-curriculum' && parts[1] === 'questions' && parts.length === 3) {
    return { view: 'shared-question', params: { questionId: decodeURIComponent(parts[2]) } };
  }
  if (parts[0] === 'courses' && parts.length === 1) return { view: 'courses', params: {} };
  if (parts[0] === 'courses' && parts[2] === 'modules' && parts.length === 3) {
    return { view: 'modules', params: { courseId: decodeURIComponent(parts[1]) } };
  }
  if (parts[0] === 'courses' && parts[2] === 'modules' && parts[4] === 'chapters' && parts.length === 5) {
    return { view: 'chapters', params: { courseId: decodeURIComponent(parts[1]), moduleId: decodeURIComponent(parts[3]) } };
  }
  if (parts[0] === 'courses' && parts[2] === 'modules' && parts[4] === 'chapters' && parts[6] === 'notes' && parts.length === 7) {
    return { view: 'notes', params: { courseId: decodeURIComponent(parts[1]), moduleId: decodeURIComponent(parts[3]), chapterId: decodeURIComponent(parts[5]) } };
  }
  if (parts[0] === 'courses' && parts[2] === 'modules' && parts[4] === 'chapters' && parts[6] === 'notes' && parts.length === 8) {
    return { view: 'note', params: { courseId: decodeURIComponent(parts[1]), moduleId: decodeURIComponent(parts[3]), chapterId: decodeURIComponent(parts[5]), noteId: decodeURIComponent(parts[7]) } };
  }
  if (parts[0] === 'courses' && parts[2] === 'modules' && parts[4] === 'chapters' && parts[6] === 'exam' && parts.length === 7) {
    return { view: 'exam-instructions', params: { courseId: decodeURIComponent(parts[1]), moduleId: decodeURIComponent(parts[3]), chapterId: decodeURIComponent(parts[5]) } };
  }
  return { view: 'dashboard', params: {} };
}

function routeToHash(view, params = {}) {
  if (view === 'profile') return '#/profile';
  if (view === 'results') return '#/results';
  if (view === 'result') return `#/results/${encodeURIComponent(params.result.id)}`;
  if (view === 'shared-curriculum') return '#/shared-curriculum';
  if (view === 'shared-course') return `#/shared-curriculum/courses/${encodeURIComponent(params.course.id)}`;
  if (view === 'shared-subject') return `#/shared-curriculum/courses/${encodeURIComponent(params.course.id)}/subjects/${encodeURIComponent(params.subject.id)}`;
  if (view === 'shared-chapter') return `#/shared-curriculum/chapters/${encodeURIComponent(params.chapter.id)}`;
  if (view === 'shared-notes') return `#/shared-curriculum/chapters/${encodeURIComponent(params.chapter.id)}/notes`;
  if (view === 'shared-note') return `#/shared-curriculum/notes/${encodeURIComponent(params.note.id)}`;
  if (view === 'shared-questions') return `#/shared-curriculum/chapters/${encodeURIComponent(params.chapter.id)}/questions`;
  if (view === 'shared-question') return `#/shared-curriculum/questions/${encodeURIComponent(params.question.id)}`;
  if (view === 'courses') return '#/courses';
  if (view === 'modules') return `#/courses/${encodeURIComponent(params.course.id)}/modules`;
  if (view === 'chapters') return `#/courses/${encodeURIComponent(params.course.id)}/modules/${encodeURIComponent(params.module.id)}/chapters`;
  if (view === 'notes') return `#/courses/${encodeURIComponent(params.course.id)}/modules/${encodeURIComponent(params.module.id)}/chapters/${encodeURIComponent(params.chapter.id)}/notes`;
  if (view === 'note') return `#/courses/${encodeURIComponent(params.course.id)}/modules/${encodeURIComponent(params.module.id)}/chapters/${encodeURIComponent(params.chapter.id)}/notes/${encodeURIComponent(params.note.id)}`;
  if (view === 'exam-instructions') return `#/courses/${encodeURIComponent(params.course.id)}/modules/${encodeURIComponent(params.module.id)}/chapters/${encodeURIComponent(params.chapter.id)}/exam`;
  return '#/dashboard';
}

function contextFromSavedAttempt(saved, courses) {
  const enrollment = courses.find((item) => item.course?.id === saved.courseId);
  return {
    course: enrollment?.course || { id: saved.courseId, title: 'Course' },
    module: { id: saved.moduleId, title: 'Module' },
    chapter: { id: saved.chapterId, title: 'Chapter' }
  };
}
