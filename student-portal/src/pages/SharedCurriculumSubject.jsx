import React, { useEffect, useState } from 'react';
import { getSharedCurriculumCourse, getSharedCurriculumSubjectChapters } from '../api/studentApi.js';
import Breadcrumbs from '../components/Breadcrumbs.jsx';
import Badge from '../components/Badge.jsx';
import InfoCard from '../components/InfoCard.jsx';
import StateBlock from '../components/StateBlock.jsx';
import { SharedAccessState } from './SharedCurriculumCourses.jsx';

export default function SharedCurriculumSubject({ courseId, subjectId, onNavigate }) {
  const [course, setCourse] = useState(null);
  const [subject, setSubject] = useState(null);
  const [chapters, setChapters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    Promise.all([
      getSharedCurriculumCourse(courseId),
      getSharedCurriculumSubjectChapters(courseId, subjectId)
    ])
      .then(([courseData, chapterData]) => {
        if (!active) return;
        const subjectGroup = (courseData.subjects || []).find((item) => (item.subject || item).id === subjectId);
        setCourse(courseData.course || null);
        setSubject(subjectGroup?.subject || null);
        setChapters(Array.isArray(chapterData.chapters) ? chapterData.chapters : []);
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
  }, [courseId, subjectId]);

  if (error) return <SharedAccessState error={error} onBack={() => onNavigate('course-content', { course: { id: courseId } })} />;

  return (
    <div className="page-stack">
      <Breadcrumbs items={[
        { label: 'My Courses', onClick: () => onNavigate('courses') },
        { label: course?.title || 'Course', onClick: () => onNavigate('course-content', { course: course || { id: courseId } }) },
        { label: subject?.title || 'Subject' }
      ]} />
      <section className="page-heading">
        <p className="eyebrow">Subject Chapters</p>
        <h2>{subject?.title || 'Subject'}</h2>
        <p>Open a chapter to read notes and practice questions.</p>
      </section>

      {loading ? <StateBlock title="Loading chapters..." /> : null}
      {!loading && chapters.length === 0 ? <StateBlock title="No chapters assigned" /> : null}

      <div className="card-grid">
        {chapters.map((chapter) => (
          <InfoCard key={chapter.id} title={chapter.title || 'Chapter'} action={<Badge tone="neutral">Order {chapter.order || 0}</Badge>}>
            <p className="muted">{chapter.description || 'No description provided.'}</p>
            <button type="button" className="primary-action compact" onClick={() => onNavigate('chapter-content', { course: course || { id: courseId }, subject: subject || { id: subjectId }, chapter })}>
              Open Chapter
            </button>
          </InfoCard>
        ))}
      </div>
    </div>
  );
}
