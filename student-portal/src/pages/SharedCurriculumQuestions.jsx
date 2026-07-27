import React, { useEffect, useState } from 'react';
import { getSharedCurriculumChapter, getSharedCurriculumChapterQuestions } from '../api/studentApi.js';
import Breadcrumbs from '../components/Breadcrumbs.jsx';
import PaginationControls from '../components/PaginationControls.jsx';
import SharedQuestionRenderer from '../components/SharedQuestionRenderer.jsx';
import StateBlock from '../components/StateBlock.jsx';
import { SharedAccessState } from './SharedCurriculumCourses.jsx';
import { paginationFrom } from './SharedCurriculumNotes.jsx';

const questionTypes = ['', 'MCQ', 'ShortAnswer', 'LongAnswer', 'Coding'];
const difficulties = ['', 'Easy', 'Medium', 'Hard'];

export default function SharedCurriculumQuestions({ chapterId, onNavigate }) {
  const [chapter, setChapter] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [filters, setFilters] = useState({ page: 1, limit: 10, search: '', questionType: '', difficulty: '', tags: '', sortBy: 'order', sortOrder: 'asc' });
  const [draft, setDraft] = useState({ search: '', tags: '' });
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
    getSharedCurriculumChapterQuestions(chapterId, filters)
      .then((data) => {
        if (!active) return;
        setQuestions(Array.isArray(data.questions) ? data.questions : []);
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

  function applyTextFilters(event) {
    event.preventDefault();
    setFilters((current) => ({
      ...current,
      page: 1,
      search: draft.search.trim(),
      tags: draft.tags.split(',').map((tag) => tag.trim()).filter(Boolean).join(',')
    }));
  }

  function updateFilter(key, value) {
    setFilters((current) => ({ ...current, page: 1, [key]: value }));
  }

  function clearFilters() {
    setDraft({ search: '', tags: '' });
    setFilters({ page: 1, limit: 10, search: '', questionType: '', difficulty: '', tags: '', sortBy: 'order', sortOrder: 'asc' });
  }

  if (error) return <SharedAccessState error={error} onBack={() => onNavigate('shared-chapter', { chapter: { id: chapterId } })} />;

  return (
    <div className="page-stack">
      <Breadcrumbs items={[
        { label: 'Shared Curriculum', onClick: () => onNavigate('shared-curriculum') },
        { label: chapter?.title || 'Chapter', onClick: () => onNavigate('shared-chapter', { chapter: chapter || { id: chapterId } }) },
        { label: 'Practice Questions' }
      ]} />
      <section className="page-heading">
        <p className="eyebrow">Practice Questions</p>
        <h2>{chapter?.title || 'Practice'}</h2>
        <p>Read-only prompts for practice. Answers and solutions are not shown.</p>
      </section>

      <form className="filter-panel wide" onSubmit={applyTextFilters}>
        <label>
          <span>Search</span>
          <input value={draft.search} maxLength={100} onChange={(event) => setDraft((current) => ({ ...current, search: event.target.value }))} placeholder="Search question text" />
        </label>
        <label>
          <span>Type</span>
          <select value={filters.questionType} onChange={(event) => updateFilter('questionType', event.target.value)}>
            {questionTypes.map((type) => <option key={type || 'all'} value={type}>{type || 'All types'}</option>)}
          </select>
        </label>
        <label>
          <span>Difficulty</span>
          <select value={filters.difficulty} onChange={(event) => updateFilter('difficulty', event.target.value)}>
            {difficulties.map((difficulty) => <option key={difficulty || 'all'} value={difficulty}>{difficulty || 'All difficulties'}</option>)}
          </select>
        </label>
        <label>
          <span>Tags</span>
          <input value={draft.tags} maxLength={200} onChange={(event) => setDraft((current) => ({ ...current, tags: event.target.value }))} placeholder="comma, separated" />
        </label>
        <button type="submit" className="primary-action compact">Apply</button>
        <button type="button" className="secondary-action" onClick={clearFilters}>Clear</button>
      </form>

      {loading ? <StateBlock title="Loading practice questions..." /> : null}
      {!loading && questions.length === 0 ? <StateBlock title="No practice questions found" /> : null}
      <div className="question-list">
        {questions.map((question) => (
          <div key={question.id} className="question-list-item">
            <SharedQuestionRenderer question={question} compact />
            <button type="button" className="primary-action compact" onClick={() => onNavigate('shared-question', { question })}>
              Open Question
            </button>
          </div>
        ))}
      </div>
      <PaginationControls {...(pagination || {})} onPageChange={(page) => setFilters((current) => ({ ...current, page }))} />
    </div>
  );
}
