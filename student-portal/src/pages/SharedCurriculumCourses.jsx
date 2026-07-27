import React, { useEffect, useState } from 'react';
import { getSharedCurriculumCourses } from '../api/studentApi.js';
import Badge from '../components/Badge.jsx';
import InfoCard from '../components/InfoCard.jsx';
import StateBlock from '../components/StateBlock.jsx';

export default function SharedCurriculumCourses({ onNavigate }) {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    getSharedCurriculumCourses()
      .then((data) => {
        if (active) setCourses(Array.isArray(data.courses) ? data.courses : []);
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
  }, []);

  if (error) return <SharedAccessState error={error} onBack={() => onNavigate('dashboard')} />;

  return (
    <div className="page-stack">
      <section className="page-heading">
        <p className="eyebrow">Shared Curriculum</p>
        <h2>Shared Courses</h2>
        <p>Open the reusable curriculum assigned to your active enrollments.</p>
      </section>

      {loading ? <StateBlock title="Loading shared courses..." /> : null}
      {!loading && courses.length === 0 ? (
        <StateBlock title="No shared curriculum available" text="Your active courses do not have shared curriculum assigned yet." />
      ) : null}

      <div className="card-grid">
        {courses.map((course) => (
          <InfoCard
            key={course.id}
            title={course.title || course.name || 'Course'}
            action={<Badge tone={course.curriculum?.available ? 'success' : 'neutral'}>{course.curriculum?.chapterCount || 0} chapters</Badge>}
          >
            <p className="muted">{course.category || 'Course'} {course.duration ? `- ${course.duration}` : ''}</p>
            {course.shortDescription ? <p>{course.shortDescription}</p> : null}
            <button type="button" className="primary-action compact" onClick={() => onNavigate('shared-course', { course })}>
              Open Shared Curriculum
            </button>
          </InfoCard>
        ))}
      </div>
    </div>
  );
}

export function SharedAccessState({ error, onBack }) {
  const titleByStatus = {
    401: 'Session expired',
    403: 'Access denied',
    404: 'Content unavailable'
  };
  return (
    <StateBlock
      title={titleByStatus[error.status] || 'Shared curriculum unavailable'}
      text={error.status === 404 ? 'This shared curriculum item is not available for your account.' : error.message}
      action={<button type="button" className="secondary-action" onClick={onBack}>Go Back</button>}
    />
  );
}
