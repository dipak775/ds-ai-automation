import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';

vi.mock('../api/studentApi.js', () => ({ submitExam: vi.fn() }));
import { submitExam } from '../api/studentApi.js';
import ActiveExam from './ActiveExam.jsx';

class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

const context = { course: { id: 'c1', title: 'Python' }, chapter: { id: 'ch1', title: 'Loops' } };
const questions = [
  { questionId: 'q1', questionText: 'What prints 0 1 2?', marks: 1, options: ['for i in range(3)', 'while', 'if'] },
  { questionId: 'q2', questionText: 'Second question', marks: 1, options: ['a', 'b'] }
];

function setup({ expiresInMs, deviceClockSkewMs = 0 } = {}) {
  const serverNow = Date.now() - deviceClockSkewMs; // a device clock that is ahead shows up as a server time in the past
  const onSubmitted = vi.fn();
  const onExpired = vi.fn();
  render(
    <ActiveExam
      attempt={{ attemptId: 'a1', questions, expiresAt: new Date(serverNow + expiresInMs).toISOString(), serverTime: new Date(serverNow).toISOString(), passMarkPercent: 40 }}
      context={context}
      onSubmitted={onSubmitted}
      onExpired={onExpired}
      onNavigate={() => {}}
    />
  );
  return { onSubmitted, onExpired };
}

const answerFirstQuestion = () => fireEvent.click(screen.getByLabelText('for i in range(3)'));
const tick = (ms) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

describe('exam screen', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.useFakeTimers();
    submitExam.mockReset();
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('submits the chosen answers automatically when time is up', async () => {
    submitExam.mockResolvedValue({ result: { id: 'r1' } });
    const { onSubmitted } = setup({ expiresInMs: 3000 });
    answerFirstQuestion();
    await tick(3500);
    expect(submitExam).toHaveBeenCalledTimes(1);
    expect(submitExam).toHaveBeenCalledWith('a1', [{ questionId: 'q1', selectedOption: 0 }]);
    expect(onSubmitted).toHaveBeenCalledWith({ id: 'r1' });
  });

  it('when the automatic submit fails it retries every 5 seconds, not in a tight loop, and stops after success', async () => {
    submitExam.mockRejectedValueOnce(new ApiError('Failed to fetch', 0)).mockRejectedValueOnce(new ApiError('Failed to fetch', 0)).mockResolvedValue({ result: { id: 'r2' } });
    const { onSubmitted } = setup({ expiresInMs: 1000 });
    answerFirstQuestion();
    await tick(1500);
    expect(submitExam).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/Trying again in a few seconds/)).toBeTruthy();
    await tick(4000);
    expect(submitExam).toHaveBeenCalledTimes(1); // still waiting, no hammering
    await tick(1500);
    expect(submitExam).toHaveBeenCalledTimes(2);
    await tick(5500);
    expect(submitExam).toHaveBeenCalledTimes(3);
    expect(onSubmitted).toHaveBeenCalledTimes(1);
    await tick(30000);
    expect(submitExam).toHaveBeenCalledTimes(3);
  });

  it('stops retrying when the server says the attempt is already finished (409)', async () => {
    submitExam.mockRejectedValue(new ApiError('Already submitted', 409));
    setup({ expiresInMs: 500 });
    await tick(1000);
    await tick(30000);
    expect(submitExam).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/already finalized/i)).toBeTruthy();
  });

  it('hands over to the expiry screen when the server says time is over (403)', async () => {
    submitExam.mockRejectedValue(new ApiError('Exam attempt has expired', 403));
    const { onExpired } = setup({ expiresInMs: 500 });
    await tick(1000);
    await tick(20000);
    expect(onExpired).toHaveBeenCalledTimes(1);
    expect(submitExam).toHaveBeenCalledTimes(1);
  });

  it('a phone clock that is 1 hour ahead does not end the exam early', async () => {
    submitExam.mockResolvedValue({ result: { id: 'r3' } });
    setup({ expiresInMs: 60000, deviceClockSkewMs: 3600 * 1000 });
    await tick(30000);
    expect(submitExam).not.toHaveBeenCalled();
    expect(screen.getByText('00:30')).toBeTruthy();
  });

  it('manual submit asks for confirmation first, then submits once', async () => {
    submitExam.mockResolvedValue({ result: { id: 'r4' } });
    const { onSubmitted } = setup({ expiresInMs: 600000 });
    answerFirstQuestion();
    fireEvent.click(screen.getByText('Submit Exam'));
    expect(submitExam).not.toHaveBeenCalled();
    await act(async () => { fireEvent.click(screen.getByText('Confirm Submit Exam')); });
    expect(submitExam).toHaveBeenCalledTimes(1);
    expect(onSubmitted).toHaveBeenCalledTimes(1);
  });

  it('a question without options does not crash the screen', () => {
    render(
      <ActiveExam
        attempt={{ attemptId: 'a2', questions: [{ questionId: 'q9', questionText: 'Broken question', marks: 1 }], expiresAt: new Date(Date.now() + 60000).toISOString() }}
        context={context}
        onSubmitted={() => {}}
        onExpired={() => {}}
        onNavigate={() => {}}
      />
    );
    expect(screen.getByText('Broken question')).toBeTruthy();
  });
});
