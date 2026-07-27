import React, { useEffect, useState } from 'react';
import { getModuleChapters } from '../api/studentApi.js';
import Breadcrumbs from '../components/Breadcrumbs.jsx';
import InfoCard from '../components/InfoCard.jsx';
import StateBlock from '../components/StateBlock.jsx';

export default function Chapters({ course, module, enrollment, onNavigate, onOpenChapter, onStartExam }) {
  const [chapters, setChapters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    getModuleChapters(course.id, module.id)
      .then((data) => {
        if (active) setChapters(Array.isArray(data.chapters) ? data.chapters : []);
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
  }, [course.id, module.id]);

  if (error) {
    return (
      <StateBlock
        title={error.status === 403 ? 'You do not have access to this course.' : 'Chapters unavailable'}
        text={error.message}
        action={<button type="button" className="secondary-action" onClick={() => onNavigate('modules', { course })}>Return to Modules</button>}
      />
    );
  }

  return (
    <div className="page-stack">
      <Breadcrumbs items={[
        { label: 'My Courses', onClick: () => onNavigate('courses') },
        { label: course.title || 'Course', onClick: () => onNavigate('modules', { course }) },
        { label: module.title || 'Module' }
      ]} />
      <section className="page-heading">
        <p className="eyebrow">Module Chapters</p>
        <h2>{module.title}</h2>
        <p>Choose a chapter to view published notes.</p>
      </section>
      {loading ? <StateBlock title="Loading chapters..." /> : null}
      {!loading && chapters.length === 0 ? <StateBlock title="No chapters published" /> : null}
      <div className="card-grid">
        {chapters.map((chapter) => (
          <InfoCard key={chapter.id} title={chapter.title}>
            <p className="muted">{chapter.description || 'No description provided.'}</p>
            <p className="small-text">Order: {chapter.order}</p>
            <div className="action-row">
              <button type="button" className="primary-action compact" onClick={() => onOpenChapter(chapter)}>
                Open Chapter
              </button>
              {enrollment?.examEnabled ? (
                <button type="button" className="secondary-action" onClick={() => onStartExam(chapter)}>
                  Take Exam
                </button>
              ) : (
                <span className="small-text">Exam access not enabled</span>
              )}
            </div>
          </InfoCard>
        ))}
      </div>
    </div>
  );
}
