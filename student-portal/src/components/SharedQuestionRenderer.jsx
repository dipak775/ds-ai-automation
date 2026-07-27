import React from 'react';
import Badge from './Badge.jsx';

export default function SharedQuestionRenderer({ question, compact = false }) {
  const safe = safeQuestion(question);
  if (!safe) return null;

  return (
    <article className={compact ? 'shared-question compact' : 'shared-question'}>
      <div className="question-meta">
        <span>{safe.questionType}</span>
        <span>{safe.marks} mark{safe.marks === 1 ? '' : 's'}</span>
      </div>
      <h3>{safe.questionText}</h3>
      <div className="badge-row">
        <Badge tone="neutral">{safe.difficulty}</Badge>
        {safe.tags.map((tag) => <Badge key={tag} tone="neutral">{tag}</Badge>)}
      </div>
      {safe.questionType === 'MCQ' ? <McqPrompt options={safe.options} /> : null}
      {safe.questionType === 'ShortAnswer' ? <PromptOnly label="Short answer" text="Write a concise response in your own words." /> : null}
      {safe.questionType === 'LongAnswer' ? <PromptOnly label="Long answer" text="Prepare a structured answer with relevant points and examples." /> : null}
      {safe.questionType === 'Coding' ? <CodingPrompt question={safe} /> : null}
    </article>
  );
}

function McqPrompt({ options }) {
  return (
    <div className="option-list readonly" aria-label="Choices">
      {options.map((option, index) => (
        <div key={`${option}-${index}`} className="option-item">
          <span className="option-letter">{String.fromCharCode(65 + index)}</span>
          <span>{option}</span>
        </div>
      ))}
    </div>
  );
}

function PromptOnly({ label, text }) {
  return (
    <div className="prompt-panel">
      <strong>{label}</strong>
      <p>{text}</p>
    </div>
  );
}

function CodingPrompt({ question }) {
  return (
    <div className="coding-prompt">
      <dl className="detail-grid">
        <div>
          <dt>Language</dt>
          <dd>{question.programmingLanguage || '-'}</dd>
        </div>
      </dl>
      {question.problemStatement ? <CodeBlock label="Problem" value={question.problemStatement} /> : null}
      {question.starterCode ? <CodeBlock label="Starter code" value={question.starterCode} /> : null}
      {question.sampleInput ? <CodeBlock label="Sample input" value={question.sampleInput} /> : null}
      {question.sampleOutput ? <CodeBlock label="Sample output" value={question.sampleOutput} /> : null}
    </div>
  );
}

function CodeBlock({ label, value }) {
  return (
    <div className="code-block">
      <strong>{label}</strong>
      <pre>{value}</pre>
    </div>
  );
}

function safeQuestion(question) {
  if (!question) return null;
  const questionType = ['MCQ', 'ShortAnswer', 'LongAnswer', 'Coding'].includes(question.questionType) ? question.questionType : 'ShortAnswer';
  return {
    id: question.id || '',
    questionType,
    questionText: question.questionText || '',
    difficulty: question.difficulty || 'Medium',
    marks: Number(question.marks) || 0,
    tags: Array.isArray(question.tags) ? question.tags.filter((tag) => typeof tag === 'string') : [],
    options: questionType === 'MCQ' && Array.isArray(question.options) ? question.options.filter((option) => typeof option === 'string') : [],
    programmingLanguage: questionType === 'Coding' ? question.programmingLanguage || '' : '',
    problemStatement: questionType === 'Coding' ? question.problemStatement || '' : '',
    starterCode: questionType === 'Coding' ? question.starterCode || '' : '',
    sampleInput: questionType === 'Coding' ? question.sampleInput || '' : '',
    sampleOutput: questionType === 'Coding' ? question.sampleOutput || '' : ''
  };
}
