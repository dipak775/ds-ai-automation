import React, { useEffect, useMemo, useState } from 'react';

export default function ExamTimer({ expiresAt, onExpired }) {
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const remainingMs = useMemo(() => Math.max(new Date(expiresAt).getTime() - now, 0), [expiresAt, now]);
  const warning = remainingMs <= 5 * 60 * 1000;

  useEffect(() => {
    if (remainingMs === 0) onExpired();
  }, [remainingMs, onExpired]);

  return (
    <div className={`exam-timer ${warning ? 'warning' : ''}`} aria-live={warning ? 'assertive' : 'polite'}>
      <span>{warning ? 'Time running low' : 'Time remaining'}</span>
      <strong>{formatTime(remainingMs)}</strong>
    </div>
  );
}

function formatTime(ms) {
  const totalSeconds = Math.ceil(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}
