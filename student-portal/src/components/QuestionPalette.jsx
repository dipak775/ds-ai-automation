import React from 'react';

export default function QuestionPalette({ questions, currentIndex, answers, onSelect }) {
  return (
    <div className="question-palette" aria-label="Question navigation">
      {questions.map((question, index) => {
        const answered = answers[question.questionId] !== undefined;
        const current = index === currentIndex;
        return (
          <button
            key={question.questionId}
            type="button"
            className={`${current ? 'current' : ''} ${answered ? 'answered' : ''}`}
            onClick={() => onSelect(index)}
            title={`Question ${index + 1}: ${answered ? 'answered' : 'unanswered'}`}
            aria-label={`Question ${index + 1}, ${answered ? 'answered' : 'unanswered'}${current ? ', current' : ''}`}
          >
            {index + 1}
          </button>
        );
      })}
    </div>
  );
}
