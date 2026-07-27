import React from 'react';
import Badge from './Badge.jsx';

export default function ResultCard({ result, action }) {
  return (
    <article className="result-card">
      <div>
        <h3>{titleOf(result.course, 'Course')}</h3>
        <p className="muted">{titleOf(result.module, 'Module')} / {titleOf(result.chapter, 'Chapter')}</p>
      </div>
      <div className="result-metrics">
        <strong>{result.score} / {result.totalMarks}</strong>
        <span>{formatPercentage(result.percentage)}</span>
        <Badge tone={result.status === 'Passed' ? 'success' : 'warning'}>{result.status}</Badge>
      </div>
      <p className="small-text">Submitted: {formatDate(result.submittedAt)}</p>
      {action}
    </article>
  );
}

export function titleOf(value, fallback) {
  if (!value) return fallback;
  if (typeof value === 'string') return value || fallback;
  return value.title || value.name || fallback;
}

export function formatPercentage(value) {
  return `${Number(value || 0).toFixed(1)}%`;
}

export function formatDate(value) {
  if (!value) return '-';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '-' : date.toLocaleString();
}
