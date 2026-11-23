import React, { useEffect, useState } from 'react';
import { getCourseChapterContent, getExamAttemptQuestions, startExam } from '../api/studentApi.js';
import { saveAttemptState } from '../auth/studentSession.js';
import Breadcrumbs from '../components/Breadcrumbs.jsx';
import InfoCard from '../components/InfoCard.jsx';

export default function ExamInstructions({ courseId, subjectId, chapterId, onNavigate, onExamReady }) {
  const [context, setContext] = useState(null);
  const [confirmStart, setConfirmStart] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    getCourseChapterContent(courseId, subjectId, chapterId)
      .then((data) => {
        if (!active) return;
        if (!data.exam?.available) throw new Error('No valid exam mapping exists for this chapter.');
        setContext({
          course: { id: courseId, title: data.courseTitle || 'Course' },
          subject: data.subject,
          chapter: data.chapter
        });
      })
      .catch((err) => active && setError(err.message))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [courseId, subjectId, chapterId]);

  async function handleStart() {
    if (!confirmStart) {
      setConfirmStart(true);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const payload = { courseId, subjectId, chapterId, questionCount: 20 };
      const data = await startExam(payload);
      saveCanonicalAttempt(data.attemptId, context);
      onExamReady(data, context);
    } catch (err) {
      if (err.status === 409 && err.attemptId) {
        try {
          const resumed = await getExamAttemptQuestions(err.attemptId);
          saveCanonicalAttempt(resumed.attemptId, context);
          onExamReady(resumed, context);
          return;
        } catch (resumeError) {
          setError(resumeError.message);
        }
      } else {
        setError(err.status === 403 ? 'Exam access is not enabled for this enrollment.' : err.message);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="page-stack">
      <Breadcrumbs items={[
        { label: 'My Courses', onClick: () => onNavigate('courses') },
        { label: context?.course.title || 'Course', onClick: () => onNavigate('course-content', { course: context?.course || { id: courseId } }) },
        { label: context?.subject.title || 'Subject', onClick: () => onNavigate('subject-content', { course: context?.course || { id: courseId }, subject: context?.subject || { id: subjectId } }) },
        { label: context?.chapter.title || 'Chapter', onClick: returnToChapter },
        { label: 'Exam' }
      ]} />
      <section className="page-heading">
        <p className="eyebrow">Chapter Exam</p>
        <h2>{context?.chapter.title || 'Chapter exam'}</h2>
        <p>Read the instructions and confirm before starting.</p>
      </section>
      {error ? <div className="form-error">{error}</div> : null}
      <InfoCard title="Exam instructions">
        <dl className="detail-grid">
          <Detail label="Course" value={context?.course.title || 'Course'} />
          <Detail label="Subject" value={context?.subject.title || 'Subject'} />
          <Detail label="Chapter" value={context?.chapter.title || 'Chapter'} />
          <Detail label="Pass mark" value="40%" />
          <Detail label="Question count" value="Up to 20 questions" />
          <Detail label="Time" value="Server controlled after start" />
        </dl>
        <ul className="instruction-list">
          <li>Unanswered questions are allowed and remain unanswered.</li>
          <li>Once submitted, the attempt cannot be submitted again.</li>
          <li>Refreshing may resume your active attempt when the server confirms it.</li>
          <li>Scores are calculated only by the server.</li>
        </ul>
        <div className="action-row">
          <button type="button" className="primary-action compact" disabled={loading || !context} onClick={handleStart}>
            {loading ? 'Starting...' : confirmStart ? 'Confirm Start Exam' : 'Start Exam'}
          </button>
          <button type="button" className="secondary-action" onClick={returnToChapter}>
            Return to Chapter
          </button>
        </div>
      </InfoCard>
    </div>
  );

  function returnToChapter() {
    onNavigate('chapter-content', {
      course: context?.course || { id: courseId },
      subject: context?.subject || { id: subjectId },
      chapter: context?.chapter || { id: chapterId }
    });
  }

  function saveCanonicalAttempt(attemptId, savedContext) {
    saveAttemptState({
      attemptId,
      courseId,
      subjectId,
      chapterId,
      courseTitle: savedContext?.course.title,
      subjectTitle: savedContext?.subject.title,
      chapterTitle: savedContext?.chapter.title,
      answers: {}
    });
  }
}

function Detail({ label, value }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
