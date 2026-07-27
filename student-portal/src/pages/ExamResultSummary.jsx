import React from 'react';
import Badge from '../components/Badge.jsx';
import InfoCard from '../components/InfoCard.jsx';
import { formatPercentage, titleOf } from '../components/ResultCard.jsx';

export default function ExamResultSummary({ result, expiredMessage, onNavigate }) {
  if (expiredMessage) {
    return (
      <div className="page-stack">
        <section className="page-heading">
          <p className="eyebrow">Exam Expired</p>
          <h2>Attempt expired</h2>
          <p>{expiredMessage}</p>
        </section>
        <div className="action-row">
          <button type="button" className="secondary-action" onClick={() => onNavigate('courses')}>Return to My Courses</button>
          <button type="button" className="secondary-action" onClick={() => onNavigate('results')}>View My Results</button>
        </div>
      </div>
    );
  }

  return (
    <div className="page-stack">
      <section className="page-heading">
        <p className="eyebrow">Submitted</p>
        <h2>Exam Result Summary</h2>
        <p>Your score was calculated by the server. Pass mark: 40%.</p>
      </section>
      <InfoCard title={titleOf(result?.course, 'Course')}>
        <dl className="detail-grid">
          <Detail label="Module" value={titleOf(result?.module, 'Module')} />
          <Detail label="Chapter" value={titleOf(result?.chapter, 'Chapter')} />
          <Detail label="Score" value={`${result?.score || 0} / ${result?.totalMarks || 0}`} />
          <Detail label="Percentage" value={formatPercentage(result?.percentage)} />
          <Detail label="Status" value={<Badge tone={result?.status === 'Passed' ? 'success' : 'warning'}>{result?.status || '-'}</Badge>} />
          <Detail label="Submitted" value={formatDate(result?.submittedAt)} />
        </dl>
      </InfoCard>
      <div className="action-row">
        <button type="button" className="primary-action compact" onClick={() => onNavigate('results')}>View My Results</button>
        <button type="button" className="secondary-action" onClick={() => onNavigate('courses')}>Return to My Courses</button>
      </div>
    </div>
  );
}

function Detail({ label, value }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function formatDate(value) {
  if (!value) return '-';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '-' : date.toLocaleString();
}
