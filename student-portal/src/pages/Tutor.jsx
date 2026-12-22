import React, { useEffect, useRef, useState } from 'react';
import { askTutor } from '../api/studentApi.js';
import StateBlock from '../components/StateBlock.jsx';

const MAX_LENGTH = 400;

export default function Tutor({ courses, loading }) {
  const [courseId, setCourseId] = useState('');
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const bottomRef = useRef(null);

  useEffect(() => {
    if (!courseId && courses.length) setCourseId(courses[0].course?.id || '');
  }, [courses, courseId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'end' });
  }, [messages, busy]);

  async function submit(event) {
    event.preventDefault();
    const text = question.trim();
    if (text.length < 3 || busy || !courseId) return;
    setError('');
    setBusy(true);
    setMessages((current) => [...current, { role: 'student', text }]);
    setQuestion('');
    try {
      const data = await askTutor(courseId, { question: text });
      setMessages((current) => [...current, { role: 'tutor', text: data.answer, sources: data.sources || [], answered: data.answered }]);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <StateBlock title="Loading..." />;
  if (!courses.length) {
    return <StateBlock title="No active course" text="The AI tutor answers from your course notes. It will work after the Institute gives you course access." />;
  }

  return (
    <div className="page-stack">
      <section className="page-heading">
        <p className="eyebrow">AI Tutor</p>
        <h2>Ask a question about your course</h2>
        <p>Answers come only from your course notes. If the notes do not cover it, the tutor will say so. Ask your teacher for anything else.</p>
      </section>

      {courses.length > 1 ? (
        <label>
          Course
          <select value={courseId} onChange={(event) => setCourseId(event.target.value)}>
            {courses.map((item) => (
              <option key={item.course?.id} value={item.course?.id}>{item.course?.title}</option>
            ))}
          </select>
        </label>
      ) : null}

      <section className="tutor-chat" aria-live="polite">
        {messages.length === 0 ? <p className="muted">Example: "for loop ki ar kibhabe likhi?"</p> : null}
        {messages.map((message, index) => (
          <div key={index} className={`tutor-bubble ${message.role}`}>
            <p className="tutor-text">{message.text}</p>
            {message.sources?.length ? (
              <p className="small-text">From notes: {message.sources.map((source) => source.title).join(', ')}</p>
            ) : null}
          </div>
        ))}
        {busy ? <div className="tutor-bubble tutor"><p className="tutor-text">Thinking...</p></div> : null}
        <div ref={bottomRef} />
      </section>

      {error ? <div className="form-error">{error}</div> : null}

      <form className="tutor-form" onSubmit={submit}>
        <textarea
          rows="2"
          maxLength={MAX_LENGTH}
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          placeholder="Type your question..."
          aria-label="Your question"
        />
        <button type="submit" className="primary-action compact" disabled={busy || question.trim().length < 3}>
          {busy ? 'Please wait...' : 'Ask'}
        </button>
      </form>
    </div>
  );
}
