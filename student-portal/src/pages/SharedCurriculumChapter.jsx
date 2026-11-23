import React, { useEffect, useMemo, useState } from 'react';
import { getCourseChapterContent } from '../api/studentApi.js';
import Breadcrumbs from '../components/Breadcrumbs.jsx';
import SharedQuestionRenderer from '../components/SharedQuestionRenderer.jsx';
import StateBlock from '../components/StateBlock.jsx';
import { SharedAccessState } from './SharedCurriculumCourses.jsx';

const questionTabs = [
  ['MCQ', 'MCQ'],
  ['ShortAnswer', 'Short Answer'],
  ['LongAnswer', 'Long Answer'],
  ['Coding', 'Coding']
];

export default function SharedCurriculumChapter({ courseId, subjectId, chapterId, onNavigate }) {
  const [data, setData] = useState(null);
  const [activeTab, setActiveTab] = useState('Overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    getCourseChapterContent(courseId, subjectId, chapterId)
      .then((result) => active && setData(result))
      .catch((err) => active && setError(err))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [courseId, subjectId, chapterId]);

  const tabs = useMemo(() => {
    if (!data) return ['Overview'];
    const rows = ['Overview'];
    if (data.notes?.length) rows.push('Notes');
    for (const [key, label] of questionTabs) if (data.questions?.[key]?.length) rows.push(label);
    if (data.exam?.available) rows.push('Exam');
    return rows;
  }, [data]);

  if (error) return <SharedAccessState error={error} onBack={() => onNavigate('courses')} />;
  if (loading) return <StateBlock title="Loading chapter content..." />;
  if (!data) return <StateBlock title="Chapter content is unavailable" />;

  const typeKey = questionTabs.find(([, label]) => label === activeTab)?.[0];
  return (
    <div className="page-stack">
      <Breadcrumbs items={[
        { label: 'My Courses', onClick: () => onNavigate('courses') },
        { label: data.subject.title },
        { label: data.chapter.title }
      ]} />
      <section className="page-heading">
        <p className="eyebrow">Chapter Content</p>
        <h2>{data.chapter.title}</h2>
        <p>{data.chapter.description || 'Study notes and practice content assigned to this course.'}</p>
      </section>
      <div className="content-tabs" role="tablist" aria-label="Chapter content">
        {tabs.map((tab) => (
          <button key={tab} type="button" className={activeTab === tab ? 'primary-action compact' : 'secondary-action compact'} onClick={() => setActiveTab(tab)}>
            {tab}
          </button>
        ))}
      </div>
      {activeTab === 'Overview' ? (
        <section className="info-card">
          <h3>Chapter overview</h3>
          <p>{data.chapter.description || 'Select an available tab to begin learning.'}</p>
          <p className="muted">{data.notes.length} note(s) and {Object.values(data.questions).flat().length} practice question(s) are assigned here.</p>
        </section>
      ) : null}
      {activeTab === 'Notes' ? data.notes.map((note) => (
        <article className="info-card" key={note.id}>
          <h3>{note.title}</h3>
          {note.summary ? <p className="muted">{note.summary}</p> : null}
          <div className="note-content">{note.content}</div>
          {note.codeExamples ? <pre><code>{note.codeExamples}</code></pre> : null}
        </article>
      )) : null}
      {typeKey ? data.questions[typeKey].map((question) => (
        <article className="info-card" key={question.id}>
          <SharedQuestionRenderer question={question} />
        </article>
      )) : null}
      {activeTab === 'Exam' && data.exam?.available ? (
        <section className="info-card">
          <h3>Chapter exam</h3>
          <p>This chapter has a verified exam mapping and your enrollment includes exam access.</p>
          <button
            type="button"
            className="primary-action compact"
            onClick={() => onNavigate('exam-instructions', {
              course: { id: courseId, title: data.courseTitle || 'Course' },
              subject: data.subject,
              chapter: data.chapter
            })}
          >
            Start Exam
          </button>
        </section>
      ) : null}
      {tabs.length === 1 ? <StateBlock title="No assigned content yet" text="This chapter is available, but its learning content has not been published." /> : null}
    </div>
  );
}
