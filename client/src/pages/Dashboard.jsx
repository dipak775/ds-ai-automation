import React from "react";
import { useEffect, useState } from 'react';
import { api } from '../api/client.js';

const cards = [
  { key: 'courses', label: 'Courses', color: 'bg-teal-600' },
  { key: 'leads', label: 'Leads', color: 'bg-coral' },
  { key: 'students', label: 'Students', color: 'bg-ink' },
  { key: 'payments', label: 'Payments', color: 'bg-indigo-600' },
  { key: 'enrollments', label: 'Enrollments', color: 'bg-cyan-700' },
  { key: 'activeEnrollments', label: 'Active Enrollments', color: 'bg-green-700' },
  { key: 'newLeads', label: 'New Leads', color: 'bg-sky-600' },
  { key: 'activeStudents', label: 'Active Students', color: 'bg-emerald-600' },
  { key: 'convertedLeads', label: 'Converted Leads', color: 'bg-violet-600' },
  { key: 'totalPendingPayments', label: 'Pending Payments', color: 'bg-red-600', format: (value) => `Rs ${value || 0}` },
  { key: 'todaysFollowUps', label: "Today's Follow-ups", color: 'bg-amber-600' },
  { key: 'belowAttendanceStudents', label: 'Below 80% Attendance', color: 'bg-orange-600' },
  { key: 'certificateEligibleStudents', label: 'Certificate Eligible', color: 'bg-teal-700' }
];

export default function Dashboard({ onNavigate }) {
  const [summary, setSummary] = useState({});
  const [error, setError] = useState('');

  useEffect(() => {
    api('/dashboard/summary').then(setSummary).catch((err) => setError(err.message));
  }, []);

  return (
    <div className="space-y-6">
      {error && <div className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map((card) => (
          <div key={card.key} className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
            <div className={`mb-4 h-2 w-14 rounded-full ${card.color}`} />
            <p className="text-sm font-medium text-slate-500">{card.label}</p>
            <p className="mt-2 text-3xl font-bold text-ink">
              {card.format ? card.format(summary[card.key]) : summary[card.key] ?? 0}
            </p>
          </div>
        ))}
      </section>
      <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <h3 className="text-lg font-bold text-ink">Pending Follow-ups</h3>
          <button onClick={() => onNavigate('ai')} className="rounded-md bg-ink px-3 py-2 text-sm font-medium text-white">
            Generate Follow-up Message
          </button>
        </div>
        <div className="mt-4 divide-y divide-slate-100">
          {(summary.pendingFollowUps || []).length === 0 ? (
            <p className="py-4 text-sm text-slate-500">No pending follow-ups for today.</p>
          ) : (
            summary.pendingFollowUps.map((item) => (
              <div key={`${item.type}-${item._id}`} className="flex flex-col gap-1 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-semibold text-ink">{item.name} <span className="font-normal text-slate-500">({item.type})</span></p>
                  <p className="text-slate-500">{item.course || item.interestedCourse} • {item.phone}</p>
                </div>
                <span className="text-slate-500">{item.nextFollowUpDate ? item.nextFollowUpDate.slice(0, 10) : 'No date'}</span>
              </div>
            ))
          )}
        </div>
      </section>
      <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <h3 className="text-lg font-bold text-ink">Quick Actions</h3>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <button onClick={() => onNavigate('leads')} className="rounded-md bg-coral px-4 py-3 font-semibold text-white">
            Add Lead
          </button>
          <button onClick={() => onNavigate('students')} className="rounded-md bg-brand px-4 py-3 font-semibold text-white">
            Add Student
          </button>
          <button onClick={() => onNavigate('ai')} className="rounded-md bg-ink px-4 py-3 font-semibold text-white">
            Generate AI Reply
          </button>
          <button onClick={() => onNavigate('payments')} className="rounded-md bg-red-600 px-4 py-3 font-semibold text-white">
            Add Payment
          </button>
          <button onClick={() => onNavigate('certificates')} className="rounded-md bg-brand px-4 py-3 font-semibold text-white">
            Certificate Report
          </button>
        </div>
      </section>
    </div>
  );
}
