import React, { useEffect, useState } from 'react';
import { getSharedCurriculumChapter } from '../api/studentApi.js';
import Breadcrumbs from '../components/Breadcrumbs.jsx';
import Badge from '../components/Badge.jsx';
import InfoCard from '../components/InfoCard.jsx';
import StateBlock from '../components/StateBlock.jsx';
import { SharedAccessState } from './SharedCurriculumCourses.jsx';

export default function SharedCurriculumChapter({ chapterId, onNavigate }) {
  const [chapter, setChapter] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    getSharedCurriculumChapter(chapterId)
      .then((data) => {
        if (active) setChapter(data.chapter || null);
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
  }, [chapterId]);

  if (error) return <SharedAccessState error={error} onBack={() => onNavigate('shared-curriculum')} />;

  return (
    <div className="page-stack">
      <Breadcrumbs items={[
        { label: 'Shared Curriculum', onClick: () => onNavigate('shared-curriculum') },
        { label: chapter?.subject?.title || 'Subject' },
        { label: chapter?.title || 'Chapter' }
      ]} />
      {loading ? <StateBlock title="Loading chapter..." /> : null}
      {!loading && chapter ? (
        <>
          <section className="page-heading">
            <p className="eyebrow">Shared Chapter</p>
            <h2>{chapter.title}</h2>
            <p>{chapter.description || 'Choose notes or practice questions for this chapter.'}</p>
          </section>
          <div className="dashboard-grid">
            <InfoCard title="Chapter Notes" action={<Badge tone="neutral">{chapter.noteCount || 0}</Badge>}>
              <p className="muted">Read the published study notes for this chapter.</p>
              <button type="button" className="primary-action compact" onClick={() => onNavigate('shared-notes', { chapter })}>
                Open Notes
              </button>
            </InfoCard>
            <InfoCard title="Practice Questions" action={<Badge tone="neutral">{chapter.questionCount || 0}</Badge>}>
              <p className="muted">Practice with visible MCQ, written, and coding prompts.</p>
              <button type="button" className="primary-action compact" onClick={() => onNavigate('shared-questions', { chapter })}>
                Open Practice
              </button>
            </InfoCard>
          </div>
        </>
      ) : null}
    </div>
  );
}
