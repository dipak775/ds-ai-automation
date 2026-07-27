import React, { useEffect, useState } from 'react';
import { getCourseModules } from '../api/studentApi.js';
import Breadcrumbs from '../components/Breadcrumbs.jsx';
import InfoCard from '../components/InfoCard.jsx';
import StateBlock from '../components/StateBlock.jsx';

export default function Modules({ course, onNavigate, onOpenModule }) {
  const [modules, setModules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    getCourseModules(course.id)
      .then((data) => {
        if (active) setModules(Array.isArray(data.modules) ? data.modules : []);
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
  }, [course.id]);

  if (error) return <AccessState error={error} onBack={() => onNavigate('courses')} />;

  return (
    <div className="page-stack">
      <Breadcrumbs items={[{ label: 'My Courses', onClick: () => onNavigate('courses') }, { label: course.title || 'Course' }]} />
      <section className="page-heading">
        <p className="eyebrow">Course Modules</p>
        <h2>{course.title || 'Course'}</h2>
        <p>Choose a module to view its chapters.</p>
      </section>
      {loading ? <StateBlock title="Loading modules..." /> : null}
      {!loading && modules.length === 0 ? <StateBlock title="No modules published" /> : null}
      <div className="card-grid">
        {modules.map((module) => (
          <InfoCard key={module.id} title={module.title}>
            <p className="muted">{module.description || 'No description provided.'}</p>
            <p className="small-text">Order: {module.order}</p>
            <button type="button" className="primary-action compact" onClick={() => onOpenModule(module)}>
              Open Module
            </button>
          </InfoCard>
        ))}
      </div>
    </div>
  );
}

function AccessState({ error, onBack }) {
  const denied = error.status === 403;
  return (
    <StateBlock
      title={denied ? 'You do not have access to this course.' : 'Content unavailable'}
      text={error.message}
      action={<button type="button" className="secondary-action" onClick={onBack}>Return to My Courses</button>}
    />
  );
}
