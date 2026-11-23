import React from 'react';
import Badge from '../components/Badge.jsx';
import InfoCard from '../components/InfoCard.jsx';
import StateBlock from '../components/StateBlock.jsx';

export default function Dashboard({ profile, courses, loading, onNavigate }) {
  const activeCourses = courses.length;

  return (
    <div className="page-stack">
      <section className="page-heading">
        <p className="eyebrow">Dashboard</p>
        <h2>Welcome, {profile?.student?.name || 'Student'}</h2>
        <p>Your learning access is controlled by Institute-approved enrollments.</p>
      </section>

      <div className="dashboard-grid">
        <InfoCard title="Active enrollments">
          <strong className="metric">{loading ? '-' : activeCourses}</strong>
          <p className="muted">Courses currently available to your portal account.</p>
        </InfoCard>
        <InfoCard title="Learning access">
          <Badge tone={activeCourses > 0 ? 'success' : 'warning'}>{activeCourses > 0 ? 'Available' : 'No active course'}</Badge>
          <p className="muted">Contact the Institute office if a purchased or approved course is missing.</p>
        </InfoCard>
      </div>

      {loading ? (
        <StateBlock title="Loading dashboard..." />
      ) : activeCourses === 0 ? (
        <StateBlock title="No active enrollments" text="Your course access will appear here after the Institute grants it." />
      ) : (
        <InfoCard
          title="Continue learning"
          action={<button type="button" className="secondary-action" onClick={() => onNavigate('courses')}>My Courses</button>}
        >
          <p className="muted">Open My Courses to view subjects, chapters, notes, and practice questions.</p>
        </InfoCard>
      )}
    </div>
  );
}
