import React from "react";
import { useEffect, useState } from 'react';
import { api } from '../api/client.js';
import StatusBadge from '../components/StatusBadge.jsx';

export default function VerifyCertificate({ certificateId }) {
  const [certificate, setCertificate] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api(`/certificates/verify/${certificateId}`)
      .then(setCertificate)
      .catch(() => setError('Certificate not found or invalid.'));
  }, [certificateId]);

  return (
    <main className="min-h-screen bg-slate-100 px-4 py-10">
      <section className="mx-auto max-w-2xl rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">Certificate Verification</p>
        <h1 className="mt-2 text-2xl font-bold text-ink">DS Computer Institute</h1>
        <p className="mt-1 text-sm text-slate-500">Thana Road, Dhupguri, West Bengal | Call: 7679004777 | WhatsApp: 8327587395</p>

        {error && <div className="mt-5 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
        {!error && !certificate && <div className="mt-5 rounded-md bg-slate-50 px-3 py-2 text-sm text-slate-600">Checking certificate...</div>}

        {certificate && (
          <div className="mt-6 space-y-4">
            <div className="flex items-center justify-between rounded-md bg-slate-50 px-4 py-3">
              <span className="text-sm font-medium text-slate-500">Certificate Status</span>
              <StatusBadge>{certificate.status}</StatusBadge>
            </div>
            <Detail label="Certificate ID" value={certificate.certificateId} />
            <Detail label="Student Name" value={certificate.studentName} />
            <Detail label="Course Name" value={certificate.courseName} />
            <Detail label="Course Duration" value={certificate.courseDuration} />
            <Detail label="Completion Date" value={formatDate(certificate.completionDate)} />
            <Detail label="Grade" value={certificate.grade} />
            {certificate.attendance !== undefined && <Detail label="Attendance" value={`${certificate.attendance || 0}%`} />}
            {certificate.examStatus !== undefined && <Detail label="Exam Status" value={certificate.examStatus} />}
          </div>
        )}
      </section>
    </main>
  );
}

function Detail({ label, value }) {
  return (
    <div className="border-b border-slate-100 pb-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 font-semibold text-ink">{value || '-'}</p>
    </div>
  );
}

function formatDate(value) {
  return value ? String(value).slice(0, 10) : '-';
}
