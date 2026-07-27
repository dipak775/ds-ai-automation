import React, { useEffect, useState } from 'react';
import { getNote } from '../api/studentApi.js';
import Breadcrumbs from '../components/Breadcrumbs.jsx';
import StateBlock from '../components/StateBlock.jsx';

export default function NoteDetail({ course, module, chapter, noteSummary, onNavigate }) {
  const [note, setNote] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    getNote(course.id, module.id, chapter.id, noteSummary.id)
      .then((data) => {
        if (active) setNote(data.note || null);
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
  }, [course.id, module.id, chapter.id, noteSummary.id]);

  if (error) {
    return (
      <StateBlock
        title={error.status === 403 ? 'Access denied for notes' : 'Note unavailable'}
        text={error.status === 404 ? 'This note is not available.' : error.message}
        action={<button type="button" className="secondary-action" onClick={() => onNavigate('notes', { course, module, chapter })}>Return to Notes</button>}
      />
    );
  }

  return (
    <div className="page-stack">
      <Breadcrumbs items={[
        { label: 'My Courses', onClick: () => onNavigate('courses') },
        { label: course.title || 'Course', onClick: () => onNavigate('modules', { course }) },
        { label: module.title || 'Module', onClick: () => onNavigate('chapters', { course, module }) },
        { label: chapter.title || 'Chapter', onClick: () => onNavigate('notes', { course, module, chapter }) },
        { label: note?.title || noteSummary.title || 'Note' }
      ]} />
      {loading ? <StateBlock title="Loading note..." /> : null}
      {!loading && note ? (
        <article className="note-detail">
          <p className="eyebrow">Note</p>
          <h2>{note.title}</h2>
          <p className="small-text">Updated: {formatDate(note.updatedAt)}</p>
          <div className="note-content">{note.content || ''}</div>
        </article>
      ) : null}
    </div>
  );
}

function formatDate(value) {
  if (!value) return '-';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '-' : date.toLocaleString();
}
