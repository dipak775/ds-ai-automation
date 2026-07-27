import React, { useEffect, useState } from 'react';
import { getSharedCurriculumQuestion } from '../api/studentApi.js';
import Breadcrumbs from '../components/Breadcrumbs.jsx';
import SharedQuestionRenderer from '../components/SharedQuestionRenderer.jsx';
import StateBlock from '../components/StateBlock.jsx';
import { SharedAccessState } from './SharedCurriculumCourses.jsx';

export default function SharedCurriculumQuestionDetail({ questionId, onNavigate }) {
  const [question, setQuestion] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    getSharedCurriculumQuestion(questionId)
      .then((data) => {
        if (active) setQuestion(data.question || null);
      })
      .catch((err) => {
        if (active) setError(err);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [questionId]);

  if (error) return <SharedAccessState error={error} onBack={() => onNavigate('shared-curriculum')} />;

  return (
    <div className="page-stack">
      <Breadcrumbs items={[
        { label: 'Shared Curriculum', onClick: () => onNavigate('shared-curriculum') },
        { label: 'Practice Question' }
      ]} />
      {loading ? <StateBlock title="Loading question..." /> : null}
      {!loading && question ? <SharedQuestionRenderer question={question} /> : null}
    </div>
  );
}
