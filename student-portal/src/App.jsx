import React, { useEffect, useMemo, useRef, useState } from 'react';
import { getExamAttemptQuestions, getExamAttemptStatus, getMyCourses, getProfile } from './api/studentApi.js';
import { clearSavedAttempt, clearStudentSession, getSavedAttempt, getStudentSession, subscribeToStudentAuth } from './auth/studentSession.js';
import AppShell from './components/AppShell.jsx';
import StateBlock from './components/StateBlock.jsx';
import Courses from './pages/Courses.jsx';
import Dashboard from './pages/Dashboard.jsx';
import ActiveExam from './pages/ActiveExam.jsx';
import ExamInstructions from './pages/ExamInstructions.jsx';
import ExamResultSummary from './pages/ExamResultSummary.jsx';
import Login from './pages/Login.jsx';
import Profile from './pages/Profile.jsx';
import ResultDetail from './pages/ResultDetail.jsx';
import Results from './pages/Results.jsx';
import Tutor from './pages/Tutor.jsx';
import SharedCurriculumChapter from './pages/SharedCurriculumChapter.jsx';
import SharedCurriculumCourse from './pages/SharedCurriculumCourse.jsx';
import SharedCurriculumSubject from './pages/SharedCurriculumSubject.jsx';

export default function App() {
  const hasLoadedRef = useRef(false);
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
      hasLoadedRef.current = false;
      setLoading((current) => ({ ...current, auth: false }));
      return;
    }
    let active = true;
    // The first load shows the full-page loader. A later token change (for example after the student
    // changes their password) refreshes the data quietly so the page they are on is not torn down.
    const quiet = hasLoadedRef.current;
    async function loadInitialData() {
      if (!quiet) setLoading({ auth: true, courses: true });
      setError('');
      try {
        const profileData = await getProfile();
        if (!active) return;
        // The server blocks everything else until the starting password is changed.
        const courseData = profileData.account?.usingDefaultPassword ? {} : await getMyCourses();
        if (!active) return;
        const courseRows = Array.isArray(courseData.courses) ? courseData.courses : [];
        setProfile(profileData);
        setCourses(courseRows);
        hasLoadedRef.current = true;
        await tryResumeAttempt(courseRows, active);
        if (route.view === 'login') navigate('dashboard');
      } catch (err) {
        if (active) setError(err.message);
      } finally {
        if (active && !quiet) setLoading({ auth: false, courses: false });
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
      const context = contextFromSavedAttempt(saved, courseRows, questionsData);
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

  if (profile?.account?.usingDefaultPassword) {
    return (
      <AppShell route={{ view: 'profile', params: {} }} student={profile.student || session.student} onNavigate={() => {}} onLogout={handleLogout}>
        <div className="form-notice" role="status">For your safety, please change your starting password to open the portal.</div>
        <Profile profile={profile} loading={false} />
      </AppShell>
    );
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
        openCourse: (enrollment) => navigate('course-content', { course: enrollment.course }),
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
  if (route.view === 'tutor') return <Tutor courses={context.courses} loading={context.coursesLoading} />;
  if (route.view === 'results') return <Results onNavigate={context.navigate} />;
  if (route.view === 'result') return <ResultDetail resultSummary={selected.result} resultId={route.params.resultId} onNavigate={context.navigate} />;
  if (route.view === 'course-content' && route.params.courseId) {
    return <SharedCurriculumCourse courseId={route.params.courseId} onNavigate={context.navigate} />;
  }
  if (route.view === 'subject-content' && route.params.courseId && route.params.subjectId) {
    return <SharedCurriculumSubject courseId={route.params.courseId} subjectId={route.params.subjectId} onNavigate={context.navigate} />;
  }
  if (route.view === 'chapter-content' && route.params.courseId && route.params.subjectId && route.params.chapterId) {
    return <SharedCurriculumChapter courseId={route.params.courseId} subjectId={route.params.subjectId} chapterId={route.params.chapterId} onNavigate={context.navigate} />;
  }
  if (route.view === 'courses') return <Courses courses={context.courses} loading={context.coursesLoading} onOpenCourse={context.openCourse} />;
  if (route.view === 'legacy-learning-deprecated') return <LegacyLearningRedirect courseId={route.params.courseId} onNavigate={context.navigate} />;
  if (route.view === 'exam-instructions' && route.params.courseId && route.params.subjectId && route.params.chapterId) {
    return <ExamInstructions {...route.params} onNavigate={context.navigate} onExamReady={context.setActiveExam} />;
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
  if (parts[0] === 'tutor') return { view: 'tutor', params: {} };
  if (parts[0] === 'results' && parts.length === 1) return { view: 'results', params: {} };
  if (parts[0] === 'results' && parts.length === 2) return { view: 'result', params: { resultId: decodeURIComponent(parts[1]) } };
  if (parts[0] === 'exams' && parts.length === 2) return { view: 'active-exam', params: { attemptId: decodeURIComponent(parts[1]) } };
  if (parts[0] === 'exam-submitted') return { view: 'exam-submitted', params: {} };
  if (parts[0] === 'shared-curriculum' && parts.length === 1) return { view: 'courses', params: {} };
  if (parts[0] === 'shared-curriculum' && parts[1] === 'courses' && parts.length === 3) {
    return { view: 'course-content', params: { courseId: decodeURIComponent(parts[2]) } };
  }
  if (parts[0] === 'shared-curriculum' && parts[1] === 'courses' && parts[3] === 'subjects' && parts.length === 5) {
    return { view: 'subject-content', params: { courseId: decodeURIComponent(parts[2]), subjectId: decodeURIComponent(parts[4]) } };
  }
  if (parts[0] === 'shared-curriculum' && parts[1] === 'courses' && parts[3] === 'subjects' && parts[5] === 'chapters' && parts.length === 7) {
    return { view: 'chapter-content', params: { courseId: decodeURIComponent(parts[2]), subjectId: decodeURIComponent(parts[4]), chapterId: decodeURIComponent(parts[6]) } };
  }
  if (parts[0] === 'courses' && parts.length === 1) return { view: 'courses', params: {} };
  if (parts[0] === 'courses' && parts.length === 2) return { view: 'course-content', params: { courseId: decodeURIComponent(parts[1]) } };
  if (parts[0] === 'courses' && parts[2] === 'subjects' && parts.length === 4) {
    return { view: 'subject-content', params: { courseId: decodeURIComponent(parts[1]), subjectId: decodeURIComponent(parts[3]) } };
  }
  if (parts[0] === 'courses' && parts[2] === 'subjects' && parts[4] === 'chapters' && parts.length === 6) {
    return { view: 'chapter-content', params: { courseId: decodeURIComponent(parts[1]), subjectId: decodeURIComponent(parts[3]), chapterId: decodeURIComponent(parts[5]) } };
  }
  if (parts[0] === 'courses' && parts[2] === 'modules' && parts.length === 3) {
    return { view: 'legacy-learning-deprecated', params: { courseId: decodeURIComponent(parts[1]) } };
  }
  if (parts[0] === 'courses' && parts[2] === 'modules' && parts[4] === 'chapters' && parts.length === 5) {
    return { view: 'legacy-learning-deprecated', params: { courseId: decodeURIComponent(parts[1]) } };
  }
  if (parts[0] === 'courses' && parts[2] === 'modules' && parts[4] === 'chapters' && parts[6] === 'notes' && parts.length === 7) {
    return { view: 'legacy-learning-deprecated', params: { courseId: decodeURIComponent(parts[1]) } };
  }
  if (parts[0] === 'courses' && parts[2] === 'modules' && parts[4] === 'chapters' && parts[6] === 'notes' && parts.length === 8) {
    return { view: 'legacy-learning-deprecated', params: { courseId: decodeURIComponent(parts[1]) } };
  }
  if (parts[0] === 'courses' && parts[2] === 'subjects' && parts[4] === 'chapters' && parts[6] === 'exam' && parts.length === 7) {
    return { view: 'exam-instructions', params: { courseId: decodeURIComponent(parts[1]), subjectId: decodeURIComponent(parts[3]), chapterId: decodeURIComponent(parts[5]) } };
  }
  return { view: 'dashboard', params: {} };
}

function routeToHash(view, params = {}) {
  if (view === 'profile') return '#/profile';
  if (view === 'tutor') return '#/tutor';
  if (view === 'results') return '#/results';
  if (view === 'result') return `#/results/${encodeURIComponent(params.result.id)}`;
  if (view === 'courses') return '#/courses';
  if (view === 'course-content') return `#/courses/${encodeURIComponent(params.course.id)}`;
  if (view === 'subject-content') return `#/courses/${encodeURIComponent(params.course.id)}/subjects/${encodeURIComponent(params.subject.id)}`;
  if (view === 'chapter-content') return `#/courses/${encodeURIComponent(params.course.id)}/subjects/${encodeURIComponent(params.subject.id)}/chapters/${encodeURIComponent(params.chapter.id)}`;
  if (view === 'exam-instructions') return `#/courses/${encodeURIComponent(params.course.id)}/subjects/${encodeURIComponent(params.subject.id)}/chapters/${encodeURIComponent(params.chapter.id)}/exam`;
  return '#/dashboard';
}

function LegacyLearningRedirect({ courseId, onNavigate }) {
  useEffect(() => {
    if (courseId) onNavigate('course-content', { course: { id: courseId } });
  }, [courseId, onNavigate]);
  return <StateBlock title={courseId ? 'Opening the current course…' : 'Legacy learning link retired'} text={courseId ? 'This bookmarked Module link now opens the canonical Course learning page.' : 'Return to My Courses to continue learning.'} />;
}

function contextFromSavedAttempt(saved, courses, attempt = {}) {
  const enrollment = courses.find((item) => item.course?.id === saved.courseId);
  const subjectId = saved.subjectId || attempt.subject?.id;
  const canonicalChapterId = saved.subjectId ? saved.chapterId : attempt.learningChapter?.id;
  return {
    course: enrollment?.course || { id: saved.courseId, title: saved.courseTitle || 'Course' },
    subject: subjectId ? { id: subjectId, title: saved.subjectTitle || attempt.subject?.title || 'Subject' } : null,
    // Legacy saved attempts retain moduleId and remain resumable even though new starts are canonical.
    module: saved.moduleId ? { id: saved.moduleId, title: 'Module' } : null,
    chapter: { id: canonicalChapterId || saved.chapterId, title: saved.chapterTitle || attempt.learningChapter?.title || 'Chapter' }
  };
}
