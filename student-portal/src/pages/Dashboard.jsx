import React, { useEffect, useState } from 'react';
import { getMyInsights } from '../api/studentApi.js';
import Badge from '../components/Badge.jsx';
import InfoCard from '../components/InfoCard.jsx';
import StateBlock from '../components/StateBlock.jsx';

export default function Dashboard({ profile, courses, loading, onNavigate }) {
  const activeCourses = courses.length;
  const [insights, setInsights] = useState(null);

  useEffect(() => {
    let active = true;
    getMyInsights()
      .then((data) => {
        if (active) setInsights(data);
      })
      .catch(() => {
        // The dashboard still works without insights.
      });
    return () => {
      active = false;
    };
  }, []);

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
            Attendance: <strong>{insights.attendancePercentage}%</strong>
            {insights.recentAveragePercent !== null ? <> | Recent exam average: <strong>{insights.recentAveragePercent}%</strong></> : null}
          </p>
          {insights.weakChapters.length > 0 ? (
            <>
              <p className="muted">Chapters to practice again:</p>
              <ul className="insight-list">
                {insights.weakChapters.map((chapter) => (
                  <li key={chapter.chapterId}>
                    <span>{chapter.subjectTitle ? `${chapter.subjectTitle} / ` : ''}{chapter.chapterTitle}</span>
                    <strong>{chapter.averagePercent}%</strong>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
          {insights.tips.map((tip) => <p key={tip} className="small-text">{tip}</p>)}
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
