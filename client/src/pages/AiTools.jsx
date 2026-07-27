import React from "react";
import { useState } from 'react';
import { api } from '../api/client.js';

export default function AiTools() {
  const [replyForm, setReplyForm] = useState({ name: '', course: '', inquiry: '' });
  const [followForm, setFollowForm] = useState({ name: '', course: '', status: 'New', notes: '' });
  const [reply, setReply] = useState('');
  const [followUp, setFollowUp] = useState('');
  const [loading, setLoading] = useState('');
  const [error, setError] = useState('');

  async function generateReply(event) {
    event.preventDefault();
    setError('');
    setLoading('reply');
    try {
      const data = await api('/ai/reply', { method: 'POST', body: JSON.stringify(replyForm) });
      setReply(data.text);
    } catch (err) {
      setReply('');
      setError(err.message);
    } finally {
      setLoading('');
    }
  }

  async function generateFollowUp(event) {
    event.preventDefault();
    setError('');
    setLoading('follow');
    try {
      const data = await api('/ai/follow-up', { method: 'POST', body: JSON.stringify(followForm) });
      setFollowUp(data.text);
    } catch (err) {
      setFollowUp('');
      setError(err.message);
    } finally {
      setLoading('');
    }
  }

  return (
    <div className="space-y-5">
      {error && (
        <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          <p className="font-semibold">AI request failed</p>
          <p className="mt-1">{error}</p>
        </div>
      )}
      <div className="grid gap-5 xl:grid-cols-2">
        <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="text-lg font-bold text-ink">AI Reply Generator</h3>
          <form onSubmit={generateReply} className="mt-4 space-y-3">
            <input placeholder="Lead name" value={replyForm.name} onChange={(e) => setReplyForm({ ...replyForm, name: e.target.value })} />
            <input placeholder="Interested course" value={replyForm.course} onChange={(e) => setReplyForm({ ...replyForm, course: e.target.value })} />
            <textarea rows="5" placeholder="Inquiry message" value={replyForm.inquiry} onChange={(e) => setReplyForm({ ...replyForm, inquiry: e.target.value })} />
            <button className="rounded-md bg-brand px-4 py-2 font-semibold text-white hover:bg-teal-800">
              {loading === 'reply' ? 'Generating...' : 'Generate Reply'}
            </button>
          </form>
          {reply && <OutputBox text={reply} />}
        </section>

        <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="text-lg font-bold text-ink">Follow-up Message Generator</h3>
          <form onSubmit={generateFollowUp} className="mt-4 space-y-3">
            <input placeholder="Lead name" value={followForm.name} onChange={(e) => setFollowForm({ ...followForm, name: e.target.value })} />
            <input placeholder="Interested course" value={followForm.course} onChange={(e) => setFollowForm({ ...followForm, course: e.target.value })} />
            <select value={followForm.status} onChange={(e) => setFollowForm({ ...followForm, status: e.target.value })}>
              <option>New</option>
              <option>Contacted</option>
              <option>Interested</option>
              <option>Not Interested</option>
              <option>Converted</option>
            </select>
            <textarea rows="5" placeholder="Notes" value={followForm.notes} onChange={(e) => setFollowForm({ ...followForm, notes: e.target.value })} />
            <button className="rounded-md bg-coral px-4 py-2 font-semibold text-white hover:bg-orange-700">
              {loading === 'follow' ? 'Generating...' : 'Generate Follow-up'}
            </button>
          </form>
          {followUp && <OutputBox text={followUp} />}
        </section>
      </div>
    </div>
  );
}

function OutputBox({ text }) {
  return (
    <div className="mt-4 rounded-md border border-slate-200 bg-slate-50 p-4">
      <p className="whitespace-pre-wrap text-sm leading-6 text-slate-700">{text}</p>
      <button
        type="button"
        onClick={() => navigator.clipboard.writeText(text)}
        className="mt-3 rounded-md bg-ink px-3 py-2 text-sm font-medium text-white hover:bg-slate-700"
      >
        Copy
      </button>
    </div>
  );
}
