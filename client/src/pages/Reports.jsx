import React from 'react';
import { useEffect, useState } from 'react';
import { api } from '../api/client.js';

const levelStyle = {
  High: 'bg-red-100 text-red-700',
  Medium: 'bg-amber-100 text-amber-700'
};

export default function Reports() {
  const [risk, setRisk] = useState({ items: [], high: 0, medium: 0 });
  const [gaps, setGaps] = useState([]);
  const [level, setLevel] = useState('');
  const [detail, setDetail] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    setError('');
    api(`/reports/at-risk${level ? `?level=${level}` : ''}`)
      .then(setRisk)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [level]);

  useEffect(() => {
    api('/reports/tutor-gaps').then((data) => setGaps(data.items || [])).catch(() => {});
  }, []);

  async function openDetail(item) {
    setError('');
    try {
      setDetail({ ...item, ...(await api(`/reports/students/${item.studentId}`)) });
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="space-y-5">
      <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-lg font-bold text-ink">Students who need attention</h3>
            <p className="mt-1 text-sm text-slate-500">
              {risk.high} high and {risk.medium} medium. Based on attendance, recent exam results and pending fees. New students (first weeks) are not flagged.
            </p>
          </div>
          <select value={level} onChange={(event) => setLevel(event.target.value)} aria-label="Filter by level">
            <option value="">All levels</option>
            <option value="High">High only</option>
            <option value="Medium">Medium only</option>
          </select>
        </div>
      </section>

      {error && <div role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}

      <section className="overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-sm">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-3 py-3">Student</th>
              <th className="px-3 py-3">Level</th>
              <th className="px-3 py-3">Why</th>
              <th className="px-3 py-3 text-right">Attendance</th>
              <th className="px-3 py-3 text-right">Exam avg</th>
              <th className="px-3 py-3" />
            </tr>
          </thead>
          <tbody>
            {loading && <tr><td className="px-3 py-6 text-slate-500" colSpan={6}>Loading...</td></tr>}
            {!loading && risk.items.length === 0 && <tr><td className="px-3 py-6 text-slate-500" colSpan={6}>Nobody needs attention right now.</td></tr>}
            {risk.items.map((item) => (
              <tr key={item.studentId} className="border-t border-slate-100 align-top">
                <td className="px-3 py-3">
                  <p className="font-semibold text-ink">{item.name}</p>
                  <p className="text-xs text-slate-500">{item.course} | {item.phone}</p>
                </td>
                <td className="px-3 py-3"><span className={`rounded-full px-2 py-1 text-xs font-semibold ${levelStyle[item.level]}`}>{item.level}</span></td>
                <td className="px-3 py-3 text-slate-600">
                  <ul className="list-disc space-y-0.5 pl-4">{item.reasons.map((reason) => <li key={reason}>{reason}</li>)}</ul>
                </td>
                <td className="px-3 py-3 text-right">{item.attendancePercentage}%</td>
                <td className="px-3 py-3 text-right">{item.recentAveragePercent === null ? '-' : `${item.recentAveragePercent}%`}</td>
                <td className="px-3 py-3"><button onClick={() => openDetail(item)} className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-50">Weak chapters</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {detail && (
        <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-start justify-between">
            <h3 className="text-lg font-bold text-ink">{detail.name}: weak chapters</h3>
            <button onClick={() => setDetail(null)} className="text-sm text-slate-500 hover:text-ink">Close</button>
          </div>
          {detail.weakChapters.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">No chapter is below the pass line yet (or no exam has been taken).</p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100 text-sm">
              {detail.weakChapters.map((chapter) => (
                <li key={chapter.chapterId} className="flex justify-between py-2">
                  <span>{chapter.subjectTitle ? `${chapter.subjectTitle} / ` : ''}{chapter.chapterTitle}</span>
                  <span className="font-semibold text-red-600">{chapter.averagePercent}% ({chapter.attempts} exams)</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <h3 className="text-lg font-bold text-ink">Topics missing from the notes</h3>
        <p className="mt-1 text-sm text-slate-500">Questions students asked the AI tutor that the notes could not answer (last 60 days). Add these topics to your notes.</p>
        {gaps.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">Nothing yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-100 text-sm">
            {gaps.map((gap) => (
              <li key={gap.question} className="flex justify-between gap-4 py-2">
                <span className="text-slate-700">{gap.question}</span>
                <span className="shrink-0 font-semibold text-ink">{gap.count}x</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
