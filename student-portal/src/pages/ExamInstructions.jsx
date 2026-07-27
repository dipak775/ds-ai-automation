import React, { useState } from 'react';
import { getExamAttemptQuestions, startExam } from '../api/studentApi.js';
import { saveAttemptState } from '../auth/studentSession.js';
import Breadcrumbs from '../components/Breadcrumbs.jsx';
import InfoCard from '../components/InfoCard.jsx';

export default function ExamInstructions({ course, module, chapter, onNavigate, onExamReady }) {
  const [confirmStart, setConfirmStart] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleStart() {
    if (!confirmStart) {
      setConfirmStart(true);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const payload = { courseId: course.id, moduleId: module.id, chapterId: chapter.id, questionCount: 20 };
      const data = await startExam(payload);
      saveAttemptState({ attemptId: data.attemptId, courseId: course.id, moduleId: module.id, chapterId: chapter.id, answers: {} });
      onExamReady(data, { course, module, chapter });
    } catch (err) {
      if (err.status === 409 && err.attemptId) {
        try {
          const resumed = await getExamAttemptQuestions(err.attemptId);
          saveAttemptState({ attemptId: resumed.attemptId, courseId: course.id, moduleId: module.id, chapterId: chapter.id, answers: {} });
          onExamReady(resumed, { course, module, chapter });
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
        { label: course.title || 'Course', onClick: () => onNavigate('modules', { course }) },
        { label: module.title || 'Module', onClick: () => onNavigate('chapters', { course, module }) },
        { label: chapter.title || 'Chapter', onClick: () => onNavigate('notes', { course, module, chapter }) },
        { label: 'Exam' }
      ]} />
      <section className="page-heading">
        <p className="eyebrow">Chapter Exam</p>
        <h2>{chapter.title}</h2>
        <p>Read the instructions and confirm before starting.</p>
      </section>
      {error ? <div className="form-error">{error}</div> : null}
      <InfoCard title="Exam instructions">
        <dl className="detail-grid">
          <Detail label="Course" value={course.title || 'Course'} />
          <Detail label="Module" value={module.title || 'Module'} />
          <Detail label="Chapter" value={chapter.title || 'Chapter'} />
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
          <button type="button" className="primary-action compact" disabled={loading} onClick={handleStart}>
            {loading ? 'Starting...' : confirmStart ? 'Confirm Start Exam' : 'Start Exam'}
          </button>
          <button type="button" className="secondary-action" onClick={() => onNavigate('notes', { course, module, chapter })}>
            Return to Chapter
          </button>
        </div>
      </InfoCard>
    </div>
  );
}

function Detail({ label, value }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
