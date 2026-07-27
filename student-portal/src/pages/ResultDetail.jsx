import React, { useEffect, useState } from 'react';
import { getMyResult } from '../api/studentApi.js';
import Badge from '../components/Badge.jsx';
import Breadcrumbs from '../components/Breadcrumbs.jsx';
import { formatDate, formatPercentage, titleOf } from '../components/ResultCard.jsx';
import StateBlock from '../components/StateBlock.jsx';

export default function ResultDetail({ resultSummary, resultId, onNavigate }) {
  const [result, setResult] = useState(resultSummary || null);
  const [loading, setLoading] = useState(!resultSummary);
  const [error, setError] = useState('');
  const id = resultSummary?.id || resultId;

  useEffect(() => {
    if (!id || resultSummary) return;
    let active = true;
    setLoading(true);
    setError('');
    getMyResult(id)
      .then((data) => {
        if (active) setResult(data.result || null);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, resultSummary]);

  if (loading) return <StateBlock title="Loading result..." />;
  if (error) return <StateBlock title="Result unavailable" text={error} action={<button type="button" className="secondary-action" onClick={() => onNavigate('results')}>Return to Results</button>} />;
  if (!result) return <StateBlock title="Result unavailable" action={<button type="button" className="secondary-action" onClick={() => onNavigate('results')}>Return to Results</button>} />;

  return (
    <div className="page-stack">
      <Breadcrumbs items={[{ label: 'My Results', onClick: () => onNavigate('results') }, { label: titleOf(result.course, 'Result') }]} />
      <section className="page-heading">
        <p className="eyebrow">Result Detail</p>
        <h2>{titleOf(result.course, 'Course')}</h2>
        <p>Only server-calculated score information is shown.</p>
      </section>
      <article className="info-card">
        <dl className="detail-grid">
          <Detail label="Course" value={titleOf(result.course, 'Course')} />
          <Detail label="Module" value={titleOf(result.module, 'Module')} />
          <Detail label="Chapter" value={titleOf(result.chapter, 'Chapter')} />
          <Detail label="Score" value={`${result.score || 0} / ${result.totalMarks || 0}`} />
          <Detail label="Percentage" value={formatPercentage(result.percentage)} />
          <Detail label="Status" value={<Badge tone={result.status === 'Passed' ? 'success' : 'warning'}>{result.status}</Badge>} />
          <Detail label="Submitted" value={formatDate(result.submittedAt)} />
        </dl>
      </article>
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
