import React, { useEffect, useMemo, useRef, useState } from 'react';

// clockOffsetMs = server time minus this device's time, so a wrong clock on the student's phone or PC
// cannot make the exam end early or late. The server decides the real deadline.
export default function ExamTimer({ expiresAt, onExpired, clockOffsetMs = 0 }) {
  const [now, setNow] = useState(Date.now());
  const firedRef = useRef(false);
  const onExpiredRef = useRef(onExpired);
  onExpiredRef.current = onExpired;

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const remainingMs = useMemo(
    () => Math.max(new Date(expiresAt).getTime() - (now + clockOffsetMs), 0),
    [expiresAt, now, clockOffsetMs]
  );
  const warning = remainingMs <= 5 * 60 * 1000;

  // Tell the exam screen once. Retrying after a failed submit is the exam screen's job (with a pause).
  useEffect(() => {
    if (remainingMs === 0 && !firedRef.current) {
      firedRef.current = true;
      onExpiredRef.current?.();
    }
  }, [remainingMs]);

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
