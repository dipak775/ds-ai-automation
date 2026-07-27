import React, { useEffect, useState } from 'react';
import { getSharedCurriculumNote } from '../api/studentApi.js';
import Breadcrumbs from '../components/Breadcrumbs.jsx';
import StateBlock from '../components/StateBlock.jsx';
import { SharedAccessState } from './SharedCurriculumCourses.jsx';
import { formatDate } from './SharedCurriculumNotes.jsx';

export default function SharedCurriculumNoteDetail({ noteId, onNavigate }) {
  const [note, setNote] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    getSharedCurriculumNote(noteId)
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
  }, [noteId]);

  if (error) return <SharedAccessState error={error} onBack={() => onNavigate('shared-curriculum')} />;

  return (
    <div className="page-stack">
      <Breadcrumbs items={[
        { label: 'Shared Curriculum', onClick: () => onNavigate('shared-curriculum') },
        { label: note?.title || 'Note' }
      ]} />
      {loading ? <StateBlock title="Loading note..." /> : null}
      {!loading && note ? (
        <article className="note-detail">
          <p className="eyebrow">Shared Note</p>
          <h2>{note.title}</h2>
          <p className="small-text">Updated: {formatDate(note.updatedAt)}</p>
          <div className="note-content">{note.content || ''}</div>
        </article>
      ) : null}
    </div>
  );
}
