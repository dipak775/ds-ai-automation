import React, { useEffect, useState } from 'react';
import { getMyInsights } from '../api/studentApi.js';
import Badge from '../components/Badge.jsx';
import InfoCard from '../components/InfoCard.jsx';
import StateBlock from '../components/StateBlock.jsx';

export default function Dashboard({ profile, courses = [], loading, onNavigate }) {
  const activeCourses = Array.isArray(courses) ? courses.length : 0;
  const [insights, setInsights] = useState(null);

  useEffect(() => {
    let active = true;
    getMyInsights()
      .then((data) => {
        // Only trust a well-formed answer; anything else just hides the progress card.
        if (active) setInsights(data && typeof data === 'object' ? data : null);
      })
      .catch(() => {
        // The dashboard still works without insights.
      });
    return () => {
      active = false;
    };
  }, []);

  const weakChapters = Array.isArray(insights?.weakChapters) ? insights.weakChapters : [];
  const tips = Array.isArray(insights?.tips) ? insights.tips : [];

  return (
    <div className="page-stack">
      {profile?.account?.usingDefaultPassword ? (
        <div className="form-notice" role="status">
          You are still using the default password the Institute gave you. Please{' '}
          <button type="button" className="link-button" onClick={() => onNavigate('profile')}>change your password</button> to keep your account safe.
        </div>
      ) : null}
      <section className="page-heading">
        <p className="eyebrow">Dashboard</p>
        <h2>Welcome, {profile?.student?.name || 'Student'}</h2>
        <p>Your learning access is controlled by Institute-approved enrollments.</p>
      </section>

      {insights ? (
        <InfoCard title="My progress">
          <p className="muted">
            {Number.isFinite(insights.attendancePercentage) ? <>Attendance: <strong>{insights.attendancePercentage}%</strong></> : null}
            {Number.isFinite(insights.recentAveragePercent) ? <> | Recent exam average: <strong>{insights.recentAveragePercent}%</strong></> : null}
          </p>
          {weakChapters.length > 0 ? (
            <>
              <p className="muted">Chapters to practice again:</p>
              <ul className="insight-list">
                {weakChapters.map((chapter) => (
                  <li key={chapter.chapterId}>
                    <span>{chapter.subjectTitle ? `${chapter.subjectTitle} / ` : ''}{chapter.chapterTitle}</span>
                    <strong>{chapter.averagePercent}%</strong>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
          {tips.map((tip) => <p key={tip} className="small-text">{tip}</p>)}
          <button type="button" className="secondary-action" onClick={() => onNavigate('tutor')}>Ask AI Tutor</button>
        </InfoCard>
      ) : null}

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
