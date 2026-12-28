import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import ExamTimer from './ExamTimer.jsx';

describe('ExamTimer', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('counts down and tells the exam screen once when time is up', () => {
    const onExpired = vi.fn();
    render(<ExamTimer expiresAt={new Date(Date.now() + 3000).toISOString()} onExpired={onExpired} />);
    expect(screen.getByText('00:03')).toBeTruthy();
    act(() => vi.advanceTimersByTime(3500));
    expect(onExpired).toHaveBeenCalledTimes(1);
    act(() => vi.advanceTimersByTime(20000));
    expect(onExpired).toHaveBeenCalledTimes(1);
  });

  it('ignores a wrong device clock: uses the server clock offset', () => {
    // The phone is one hour AHEAD of the server. Without the offset the exam would look finished at once.
    const serverNow = Date.now() - 3600 * 1000;
    const offset = serverNow - Date.now();
    const onExpired = vi.fn();
    render(<ExamTimer expiresAt={new Date(serverNow + 60000).toISOString()} clockOffsetMs={offset} onExpired={onExpired} />);
    expect(screen.getByText('01:00')).toBeTruthy();
    expect(onExpired).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(61000));
    expect(onExpired).toHaveBeenCalledTimes(1);
  });

  it('a phone clock that is BEHIND does not give extra time either', () => {
    const serverNow = Date.now() + 2 * 3600 * 1000;
    const offset = serverNow - Date.now();
    const onExpired = vi.fn();
    render(<ExamTimer expiresAt={new Date(serverNow + 5000).toISOString()} clockOffsetMs={offset} onExpired={onExpired} />);
    act(() => vi.advanceTimersByTime(5500));
    expect(onExpired).toHaveBeenCalledTimes(1);
  });

  it('warns when five minutes or less are left', () => {
    render(<ExamTimer expiresAt={new Date(Date.now() + 4 * 60 * 1000).toISOString()} onExpired={() => {}} />);
    expect(screen.getByText('Time running low')).toBeTruthy();
  });
});
