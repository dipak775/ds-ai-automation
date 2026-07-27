import React from 'react';
import Badge from '../components/Badge.jsx';
import InfoCard from '../components/InfoCard.jsx';
import StateBlock from '../components/StateBlock.jsx';

export default function Courses({ courses, loading, onOpenCourse }) {
  return (
    <div className="page-stack">
      <section className="page-heading">
        <p className="eyebrow">Learning</p>
        <h2>My Courses</h2>
        <p>Only Institute-approved active enrollments are listed here.</p>
      </section>

      {loading ? <StateBlock title="Loading courses..." /> : null}
      {!loading && courses.length === 0 ? (
        <StateBlock title="No courses available" text="Ask the Institute office to grant portal access for your course." />
      ) : null}

      <div className="card-grid">
        {courses.map((enrollment) => {
          const course = enrollment.course || {};
          return (
            <InfoCard
              key={enrollment.id}
              title={course.title || course.name || 'Course'}
              action={<Badge tone="success">{enrollment.status}</Badge>}
            >
              <p className="muted">{course.category || 'Course'} {course.duration ? `- ${course.duration}` : ''}</p>
              <div className="badge-row">
                <Badge tone={enrollment.notesEnabled ? 'success' : 'warning'}>Notes {enrollment.notesEnabled ? 'Enabled' : 'Disabled'}</Badge>
                <Badge tone={enrollment.examEnabled ? 'success' : 'neutral'}>Exam {enrollment.examEnabled ? 'Enabled' : 'Not available yet'}</Badge>
              </div>
              <p className="small-text">Access: {formatDate(enrollment.accessStartDate) || 'Now'} to {formatDate(enrollment.accessEndDate) || 'No end date'}</p>
              <button type="button" className="primary-action compact" onClick={() => onOpenCourse(enrollment)}>
                Open Course
              </button>
            </InfoCard>
          );
        })}
      </div>
    </div>
  );
}

function formatDate(value) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString();
}
