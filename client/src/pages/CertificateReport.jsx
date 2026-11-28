import React from "react";
import QRCode from 'qrcode';
import { useEffect, useMemo, useState } from 'react';
import { api } from '../api/client.js';
import CrudTable from '../components/CrudTable.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { buildCertificateVerificationUrl } from '../config/urls.js';
import { escapeHtml, printHtml } from '../utils/print.js';

export default function CertificateReport() {
  const [report, setReport] = useState({ eligible: [], notEligible: [] });
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [eligibilityFilter, setEligibilityFilter] = useState('');

  useEffect(() => {
    api('/students/certificate-report').then(setReport).catch((err) => setError(err.message));
  }, []);

  const allRows = useMemo(() => [...report.eligible, ...report.notEligible], [report]);
  const filteredRows = useMemo(() => {
    const term = search.toLowerCase();
    return allRows.filter((student) => {
      const matchesSearch = [student.name, student.phone, student.course].some((value) => String(value || '').toLowerCase().includes(term));
      const matchesEligibility =
        !eligibilityFilter ||
        (eligibilityFilter === 'Eligible' && student.eligible) ||
        (eligibilityFilter === 'Not Eligible' && !student.eligible);
      return matchesSearch && matchesEligibility;
    });
  }, [allRows, search, eligibilityFilter]);

  const columns = [
    { key: 'name', label: 'Student' },
    { key: 'course', label: 'Course' },
    { key: 'courseDuration', label: 'Duration', render: (row) => row.courseDuration || '-' },
    { key: 'completionDate', label: 'Completion', render: (row) => formatDate(row.completionDate) || '-' },
    { key: 'attendancePercentage', label: 'Attendance', render: (row) => `${row.attendancePercentage}%` },
    { key: 'examStatus', label: 'Exam', render: (row) => <StatusBadge>{row.examStatus}</StatusBadge> },
    { key: 'dueAmount', label: 'Due', render: (row) => `Rs ${row.dueAmount}` },
    { key: 'eligible', label: 'Eligibility', render: (row) => <StatusBadge>{row.eligible ? 'Eligible' : 'Not Eligible'}</StatusBadge> },
    { key: 'reason', label: 'Reason', render: getEligibilityReason }
  ];

  async function printCertificate(student) {
    const completionDate = formatDate(student.completionDate) || new Date().toISOString().slice(0, 10);
    const admissionDate = formatDate(student.admissionDate) || '-';
    const certificateId = getCertificateId(student);
    const grade = getGrade(student);
    const verificationUrl = getVerificationUrl(certificateId);
    const qrCodeUrl = await QRCode.toDataURL(verificationUrl, {
      errorCorrectionLevel: 'M',
      margin: 1,
      scale: 6,
      color: {
        dark: '#1e3a8a',
        light: '#ffffff'
      }
    });
    const photoHtml = student.photoUrl
      ? `<img class="photo-img" src="${escapeHtml(student.photoUrl)}" alt="Student photo" />`
      : 'Student Photo';
    const body = `<div class="no-print print-toolbar">
      <button type="button" onclick="window.print()">Print Certificate / Download as PDF</button>
      <p>Before printing, turn off Headers and Footers, enable Background graphics, and select landscape orientation.</p>
    </div>
    <div class="certificate-print-page">
      <div class="landscape-certificate">
        <div class="cert-watermark">DS COMPUTER INSTITUTE</div>
        <div class="cert-corner tl"></div>
        <div class="cert-corner tr"></div>
        <div class="cert-corner bl"></div>
        <div class="cert-corner br"></div>
        <div class="cert-layout">
          <aside class="cert-side"></aside>

          <main class="cert-main">
            <header>
              <p class="cert-kicker">Professional Computer Education</p>
              <h1 class="cert-heading">CERTIFICATE</h1>
              <p class="cert-institute">DS Computer Institute</p>
              <p class="cert-contact">Thana Road, Dhupguri, West Bengal | Call: 7679004777 | WhatsApp: 8327587395</p>
            </header>

            <section class="cert-text">
              This is to certify that<br />
              <span class="cert-name">${escapeHtml(student.name)}</span><br />
              has successfully completed the course of<br />
              <span class="cert-course">${escapeHtml(student.course)}</span><br />
              at DS Computer Institute.
            </section>

            <section class="cert-meta">
              ${meta('Course Duration', student.courseDuration || 'As per course record')}
              ${meta('Admission Date', admissionDate)}
              ${meta('Completion Date', completionDate)}
              ${meta('Certificate ID', certificateId)}
            </section>
          </main>

          <aside class="cert-right">
            <div class="cert-box">
              <div class="cert-box-title">Performance</div>
              <div class="performance-row"><span>Grade</span><strong>${escapeHtml(grade)}</strong></div>
              <div class="performance-row"><span>Attendance</span><strong>${escapeHtml(student.attendancePercentage || 0)}%</strong></div>
              <div class="performance-row"><span>Exam Status</span><strong>${escapeHtml(student.examStatus || '-')}</strong></div>
            </div>
            <div class="photo-placeholder">${photoHtml}</div>
            <div class="qr-placeholder"><img class="qr-img" src="${escapeHtml(qrCodeUrl)}" alt="Online verification QR" /></div>
            <div class="cert-serial">
              <div><strong>Serial No.</strong> ${escapeHtml(certificateId)}</div>
            </div>
          </aside>
        </div>
      </div>
    </div>`;
    printHtml(`Certificate - ${student.name}`, body, {
      pageSize: 'A4 landscape',
      pageMargin: '0',
      autoPrint: false
    });
  }

  return (
    <div className="space-y-5">
      {error && <div className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
      <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid gap-3 md:grid-cols-3">
          <input placeholder="Search name, phone, course" value={search} onChange={(e) => setSearch(e.target.value)} />
          <select value={eligibilityFilter} onChange={(e) => setEligibilityFilter(e.target.value)}>
            <option value="">All students</option>
            <option>Eligible</option>
            <option>Not Eligible</option>
          </select>
          <div className="rounded-md bg-slate-50 px-3 py-2 text-sm font-medium text-slate-600">
            Eligible: {report.eligible.length} / Total: {allRows.length}
          </div>
        </div>
      </section>
      <section className="space-y-3">
        <h3 className="text-lg font-bold text-ink">Certificate Report</h3>
        <CrudTable
          columns={columns}
          rows={filteredRows}
          renderActions={(row) =>
            row.eligible ? (
              <button
                type="button"
                onClick={() => printCertificate(row)}
                className="rounded-md bg-brand px-3 py-1.5 font-medium text-white hover:bg-teal-800"
              >
                Generate Certificate
              </button>
            ) : null
          }
        />
      </section>
    </div>
  );
}

function getEligibilityReason(row) {
  if (row.eligible) return 'Ready';

  const reasons = [];
  if (!row.checks?.paymentCompleted) reasons.push('Payment pending');
  if (!row.checks?.attendanceOk) reasons.push('Attendance below 80%');
  if (!row.checks?.examPassed) reasons.push('Exam not passed');
  if (!row.checks?.courseCompleted) reasons.push('Course not completed');
  return reasons.join(', ');
}

function formatDate(value) {
  return value ? String(value).slice(0, 10) : '';
}

function getCertificateId(student) {
  // Server-issued random number. The old record-id based format is only a fallback for old data.
  if (student.certificateId) return student.certificateId;
  return `DSCI-${String(student._id || student.phone || Date.now()).slice(-6).toUpperCase()}`;
}

function getGrade(student) {
  const attendance = Number(student.attendancePercentage || 0);
  if (attendance >= 95) return 'A+';
  if (attendance >= 90) return 'A';
  if (attendance >= 85) return 'B+';
  return 'B';
}

function getVerificationUrl(certificateId) {
  return buildCertificateVerificationUrl(certificateId);
}

function meta(label, value) {
  return `<div class="cert-meta-item"><span class="cert-meta-label">${escapeHtml(label)}</span><span class="cert-meta-value">${escapeHtml(value || '-')}</span></div>`;
}
