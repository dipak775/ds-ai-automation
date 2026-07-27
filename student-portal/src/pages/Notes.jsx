import React, { useEffect, useState } from 'react';
import { getChapterNotes } from '../api/studentApi.js';
import Breadcrumbs from '../components/Breadcrumbs.jsx';
import InfoCard from '../components/InfoCard.jsx';
import StateBlock from '../components/StateBlock.jsx';

export default function Notes({ course, module, chapter, onNavigate, onOpenNote }) {
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    getChapterNotes(course.id, module.id, chapter.id)
      .then((data) => {
        if (active) setNotes(Array.isArray(data.notes) ? data.notes : []);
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
  }, [course.id, module.id, chapter.id]);

  if (error) {
    return (
      <StateBlock
        title={error.status === 403 ? 'Access denied for notes' : 'Notes unavailable'}
        text={error.status === 403 ? 'Notes access is not enabled for this enrollment.' : error.message}
        action={<button type="button" className="secondary-action" onClick={() => onNavigate('chapters', { course, module })}>Return to Chapters</button>}
      />
    );
  }

  return (
    <div className="page-stack">
      <Breadcrumbs items={[
        { label: 'My Courses', onClick: () => onNavigate('courses') },
        { label: course.title || 'Course', onClick: () => onNavigate('modules', { course }) },
        { label: module.title || 'Module', onClick: () => onNavigate('chapters', { course, module }) },
        { label: chapter.title || 'Chapter' }
      ]} />
      <section className="page-heading">
        <p className="eyebrow">Published Notes</p>
        <h2>{chapter.title}</h2>
        <p>Open a note to read the plain-text content.</p>
      </section>
      {loading ? <StateBlock title="Loading notes..." /> : null}
      {!loading && notes.length === 0 ? <StateBlock title="No notes published" /> : null}
      <div className="card-grid">
        {notes.map((note) => (
          <InfoCard key={note.id} title={note.title}>
            <p className="small-text">Updated: {formatDate(note.updatedAt)}</p>
            <button type="button" className="primary-action compact" onClick={() => onOpenNote(note)}>
              Read Note
            </button>
          </InfoCard>
        ))}
      </div>
    </div>
  );
}

function formatDate(value) {
  if (!value) return '-';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '-' : date.toLocaleDateString();
}
