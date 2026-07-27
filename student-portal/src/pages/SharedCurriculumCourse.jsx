import React, { useEffect, useState } from 'react';
import { getSharedCurriculumCourse } from '../api/studentApi.js';
import Breadcrumbs from '../components/Breadcrumbs.jsx';
import InfoCard from '../components/InfoCard.jsx';
import StateBlock from '../components/StateBlock.jsx';
import { SharedAccessState } from './SharedCurriculumCourses.jsx';

export default function SharedCurriculumCourse({ courseId, onNavigate }) {
  const [course, setCourse] = useState(null);
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    getSharedCurriculumCourse(courseId)
      .then((data) => {
        if (!active) return;
        setCourse(data.course || null);
        setSubjects(Array.isArray(data.subjects) ? data.subjects : []);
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
  }, [courseId]);

  if (error) return <SharedAccessState error={error} onBack={() => onNavigate('shared-curriculum')} />;

  return (
    <div className="page-stack">
      <Breadcrumbs items={[
        { label: 'Shared Curriculum', onClick: () => onNavigate('shared-curriculum') },
        { label: course?.title || 'Course' }
      ]} />
      <section className="page-heading">
        <p className="eyebrow">Course Subjects</p>
        <h2>{course?.title || 'Shared Curriculum'}</h2>
        <p>Choose a subject to view the chapters assigned to this course.</p>
      </section>

      {loading ? <StateBlock title="Loading subjects..." /> : null}
      {!loading && subjects.length === 0 ? <StateBlock title="No subjects assigned" /> : null}

      <div className="card-grid">
        {subjects.map((group) => {
          const subject = group.subject || group;
          const chapters = Array.isArray(group.chapters) ? group.chapters : [];
          return (
            <InfoCard key={subject.id} title={subject.title || 'Subject'}>
              <p className="muted">{subject.category || 'Subject'} {subject.slug ? `- ${subject.slug}` : ''}</p>
              {subject.description ? <p>{subject.description}</p> : null}
              <p className="small-text">{chapters.length} assigned chapter{chapters.length === 1 ? '' : 's'}</p>
              <button type="button" className="primary-action compact" onClick={() => onNavigate('shared-subject', { course: course || { id: courseId }, subject })}>
                View Chapters
              </button>
            </InfoCard>
          );
        })}
      </div>
    </div>
  );
}
