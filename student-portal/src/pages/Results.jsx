import React, { useEffect, useState } from 'react';
import { getMyResults } from '../api/studentApi.js';
import ResultCard from '../components/ResultCard.jsx';
import StateBlock from '../components/StateBlock.jsx';

export default function Results({ onNavigate }) {
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    getMyResults({ limit: 20 })
      .then((data) => {
        if (active) setResults(Array.isArray(data.results) ? data.results : []);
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
  }, []);

  return (
    <div className="page-stack">
      <section className="page-heading">
        <p className="eyebrow">Results</p>
        <h2>My Results</h2>
        <p>Read-only exam results from your submitted attempts.</p>
      </section>
      {error ? <div className="form-error">{error}</div> : null}
      {loading ? <StateBlock title="Loading results..." /> : null}
      {!loading && results.length === 0 ? <StateBlock title="No results yet" text="Submitted exam results will appear here." /> : null}
      <div className="result-grid">
        {results.map((result) => (
          <ResultCard
            key={result.id}
            result={result}
            action={<button type="button" className="secondary-action" onClick={() => onNavigate('result', { result })}>View Details</button>}
          />
        ))}
      </div>
    </div>
  );
}
