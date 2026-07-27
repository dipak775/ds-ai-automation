import React, { useEffect, useState } from 'react';
import { getSharedCurriculumChapter, getSharedCurriculumChapterNotes } from '../api/studentApi.js';
import Breadcrumbs from '../components/Breadcrumbs.jsx';
import InfoCard from '../components/InfoCard.jsx';
import PaginationControls from '../components/PaginationControls.jsx';
import StateBlock from '../components/StateBlock.jsx';
import { SharedAccessState } from './SharedCurriculumCourses.jsx';

export default function SharedCurriculumNotes({ chapterId, onNavigate }) {
  const [chapter, setChapter] = useState(null);
  const [notes, setNotes] = useState([]);
  const [filters, setFilters] = useState({ page: 1, limit: 10, search: '', sortBy: 'order', sortOrder: 'asc' });
  const [draftSearch, setDraftSearch] = useState('');
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    getSharedCurriculumChapter(chapterId)
      .then((data) => {
        if (active) setChapter(data.chapter || null);
      })
      .catch((err) => {
        if (active) setError(err);
      });
    return () => {
      active = false;
    };
  }, [chapterId]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    getSharedCurriculumChapterNotes(chapterId, filters)
      .then((data) => {
        if (!active) return;
        setNotes(Array.isArray(data.notes) ? data.notes : []);
        setPagination(paginationFrom(data));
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
  }, [chapterId, filters]);

  function applySearch(event) {
    event.preventDefault();
    setFilters((current) => ({ ...current, page: 1, search: draftSearch.trim() }));
  }

  if (error) return <SharedAccessState error={error} onBack={() => onNavigate('shared-chapter', { chapter: { id: chapterId } })} />;

  return (
    <div className="page-stack">
      <Breadcrumbs items={[
        { label: 'Shared Curriculum', onClick: () => onNavigate('shared-curriculum') },
        { label: chapter?.title || 'Chapter', onClick: () => onNavigate('shared-chapter', { chapter: chapter || { id: chapterId } }) },
        { label: 'Notes' }
      ]} />
      <section className="page-heading">
        <p className="eyebrow">Chapter Notes</p>
        <h2>{chapter?.title || 'Notes'}</h2>
        <p>Published notes assigned through shared curriculum.</p>
      </section>

      <form className="filter-panel" onSubmit={applySearch}>
        <label>
          <span>Search notes</span>
          <input value={draftSearch} maxLength={100} onChange={(event) => setDraftSearch(event.target.value)} placeholder="Search by title" />
        </label>
        <button type="submit" className="primary-action compact">Search</button>
        {filters.search ? <button type="button" className="secondary-action" onClick={() => { setDraftSearch(''); setFilters((current) => ({ ...current, page: 1, search: '' })); }}>Clear</button> : null}
      </form>

      {loading ? <StateBlock title="Loading notes..." /> : null}
      {!loading && notes.length === 0 ? <StateBlock title="No notes found" /> : null}
      <div className="card-grid">
        {notes.map((note) => (
          <InfoCard key={note.id} title={note.title || 'Note'}>
            <p className="small-text">Updated: {formatDate(note.updatedAt)}</p>
            <button type="button" className="primary-action compact" onClick={() => onNavigate('shared-note', { note })}>
              Read Note
            </button>
          </InfoCard>
        ))}
      </div>
      <PaginationControls {...(pagination || {})} onPageChange={(page) => setFilters((current) => ({ ...current, page }))} />
    </div>
  );
}

export function paginationFrom(data) {
  return {
    page: data.page || 1,
    totalPages: data.totalPages || 1,
    hasPreviousPage: Boolean(data.hasPreviousPage),
    hasNextPage: Boolean(data.hasNextPage)
  };
}

export function formatDate(value) {
  if (!value) return '-';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '-' : date.toLocaleDateString();
}
