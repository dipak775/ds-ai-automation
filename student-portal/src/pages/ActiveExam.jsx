import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { submitExam } from '../api/studentApi.js';
import { clearSavedAttempt, saveAttemptState } from '../auth/studentSession.js';
import ExamTimer from '../components/ExamTimer.jsx';
import QuestionPalette from '../components/QuestionPalette.jsx';
import StateBlock from '../components/StateBlock.jsx';

export default function ActiveExam({ attempt, context, restoredAnswers = {}, onSubmitted, onExpired, onNavigate }) {
  const questions = Array.isArray(attempt.questions) ? attempt.questions : [];
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState(() => validateRestoredAnswers(restoredAnswers, questions));
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const answeredCount = Object.keys(answers).length;
  const unansweredCount = Math.max(questions.length - answeredCount, 0);
  const currentQuestion = questions[currentIndex];

  useEffect(() => {
    saveAttemptState({
      attemptId: attempt.attemptId,
      courseId: context.course.id,
      subjectId: context.subject?.id,
      moduleId: context.module?.id,
      chapterId: context.chapter.id,
      courseTitle: context.course.title,
      subjectTitle: context.subject?.title,
      chapterTitle: context.chapter.title,
      answers
    });
  }, [answers, attempt.attemptId, context]);

  useEffect(() => {
    function warnBeforeUnload(event) {
      event.preventDefault();
      event.returnValue = '';
    }
    if (!submitting) window.addEventListener('beforeunload', warnBeforeUnload);
    return () => window.removeEventListener('beforeunload', warnBeforeUnload);
  }, [submitting]);

  const finalize = useCallback(async () => {
    if (submitting) return;
    const submissionAnswers = Object.entries(answers).map(([questionId, selectedOption]) => ({ questionId, selectedOption }));
    if (new Set(submissionAnswers.map((answer) => answer.questionId)).size !== submissionAnswers.length) {
      setError('Duplicate answers detected. Reload the attempt and try again.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const data = await submitExam(attempt.attemptId, submissionAnswers);
      clearSavedAttempt();
      onSubmitted(data.result);
    } catch (err) {
      if (err.status === 403) {
        clearSavedAttempt();
        onExpired(err.message);
      } else if (err.status === 409) {
        clearSavedAttempt();
        setError('This attempt is already finalized.');
      } else {
        setError(err.message);
      }
    } finally {
      setSubmitting(false);
    }
  }, [answers, attempt.attemptId, onExpired, onSubmitted, submitting]);

  if (!questions.length) {
    return <StateBlock title="No questions available" text="This attempt cannot be displayed." action={<button type="button" className="secondary-action" onClick={() => onNavigate('courses')}>Return to My Courses</button>} />;
  }

  return (
    <div className="exam-layout">
      <section className="exam-header-card">
        <div>
          <p className="eyebrow">Active Exam</p>
          <h2>{context.chapter.title}</h2>
          <p className="muted">Pass mark: 40%</p>
        </div>
        <ExamTimer expiresAt={attempt.expiresAt} onExpired={finalize} />
      </section>

      {error ? <div className="form-error">{error}</div> : null}

      <section className="question-card">
        <div className="question-meta">
          <span>Question {currentIndex + 1} of {questions.length}</span>
          <span>{currentQuestion.marks} mark{currentQuestion.marks === 1 ? '' : 's'}</span>
        </div>
        <h3>{currentQuestion.questionText}</h3>
        <div className="option-list" role="radiogroup" aria-label={`Question ${currentIndex + 1} options`}>
          {currentQuestion.options.map((option, optionIndex) => (
            <label key={`${currentQuestion.questionId}-${optionIndex}`} className="option-item">
              <input
                type="radio"
                name={currentQuestion.questionId}
                checked={answers[currentQuestion.questionId] === optionIndex}
                onChange={() => {
                  setConfirmSubmit(false);
                  setAnswers((current) => ({ ...current, [currentQuestion.questionId]: optionIndex }));
                }}
              />
              <span>{option}</span>
            </label>
          ))}
        </div>
      </section>

      <aside className="exam-side-card">
        <div className="exam-counts">
          <span>Answered: {answeredCount}</span>
          <span>Unanswered: {unansweredCount}</span>
        </div>
        <QuestionPalette questions={questions} currentIndex={currentIndex} answers={answers} onSelect={(index) => { setConfirmSubmit(false); setCurrentIndex(index); }} />
        <div className="action-row spread">
          <button type="button" className="secondary-action" disabled={currentIndex === 0 || submitting} onClick={() => setCurrentIndex((index) => index - 1)}>Previous</button>
          <button type="button" className="secondary-action" disabled={currentIndex >= questions.length - 1 || submitting} onClick={() => setCurrentIndex((index) => index + 1)}>Next</button>
        </div>
        {confirmSubmit ? (
          <div className="submit-confirm">
            <p>Total: {questions.length}. Answered: {answeredCount}. Unanswered: {unansweredCount}.</p>
            <p>Unanswered questions will remain unanswered.</p>
          </div>
        ) : null}
        <button
          type="button"
          className="primary-action"
          disabled={submitting}
          onClick={() => confirmSubmit ? finalize() : setConfirmSubmit(true)}
        >
          {submitting ? 'Submitting...' : confirmSubmit ? 'Confirm Submit Exam' : 'Submit Exam'}
        </button>
      </aside>
    </div>
  );
}

function validateRestoredAnswers(savedAnswers, questions) {
  const valid = {};
  const questionMap = new Map(questions.map((question) => [question.questionId, question]));
  Object.entries(savedAnswers || {}).forEach(([questionId, selectedOption]) => {
    const question = questionMap.get(questionId);
    const optionIndex = Number(selectedOption);
    if (question && Number.isInteger(optionIndex) && optionIndex >= 0 && optionIndex < question.options.length) {
      valid[questionId] = optionIndex;
    }
  });
  return valid;
}
