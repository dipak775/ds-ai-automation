import React, { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../api/client.js';
import { getResult, listResults } from '../api/results.js';
import CrudTable from '../components/CrudTable.jsx';

const defaultFilters = { studentId: '', courseId: '', status: '', page: 1, limit: 20 };

export default function Results() {
  const [students, setStudents] = useState([]);
  const [courses, setCourses] = useState([]);
  const [filters, setFilters] = useState(defaultFilters);
  const [results, setResults] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, pages: 1 });
  const [loading, setLoading] = useState({ filters: true, results: false, detail: false });
  const [error, setError] = useState('');
  const [detail, setDetail] = useState(null);
  const requestIdRef = useRef(0);
  const detailPanelRef = useRef(null);

  useEffect(() => {
    let active = true;
    async function loadFilters() {
      setLoading((current) => ({ ...current, filters: true }));
      try {
        const [studentRows, courseRows] = await Promise.all([api('/students'), api('/courses')]);
        if (!active) return;
        setStudents(Array.isArray(studentRows) ? studentRows : []);
        setCourses(Array.isArray(courseRows) ? courseRows : []);
      } catch (err) {
        if (active) setError(err.message);
      } finally {
        if (active) setLoading((current) => ({ ...current, filters: false }));
      }
    }
    loadFilters();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;
    setLoading((current) => ({ ...current, results: true }));
    setError('');

    listResults(filters)
      .then((data) => {
        if (requestIdRef.current !== requestId) return;
        const rows = Array.isArray(data.results) ? data.results.map(normalizeResultRow) : [];
        setResults(rows);
        setPagination(normalizePagination(data.pagination, rows.length, filters));
      })
      .catch((err) => {
        if (requestIdRef.current !== requestId) return;
        setResults([]);
        setPagination({ page: filters.page, limit: filters.limit, total: 0, pages: 1 });
        setError(err.message);
      })
      .finally(() => {
        if (requestIdRef.current === requestId) setLoading((current) => ({ ...current, results: false }));
      });
  }, [filters]);

  const summary = useMemo(() => {
    const passed = results.filter((result) => result.status === 'Passed').length;
    const failed = results.filter((result) => result.status === 'Failed').length;
    const totalPercentage = results.reduce((sum, result) => sum + Number(result.percentage || 0), 0);
    return {
      shown: results.length,
      passed,
      failed,
      average: results.length ? totalPercentage / results.length : 0
    };
  }, [results]);

  function updateFilter(key, value) {
    setDetail(null);
    setFilters((current) => ({ ...current, [key]: value, page: 1 }));
  }

  function resetFilters() {
    setDetail(null);
    setFilters(defaultFilters);
  }

  function changePage(nextPage) {
    setDetail(null);
    setFilters((current) => ({ ...current, page: nextPage }));
  }

  async function openDetail(resultId) {
    setLoading((current) => ({ ...current, detail: true }));
    setError('');
    try {
      const data = await getResult(resultId);
      setDetail(normalizeResultRow(data.result));
      window.setTimeout(() => detailPanelRef.current?.focus(), 0);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading((current) => ({ ...current, detail: false }));
    }
  }

  const columns = [
    {
      key: 'student',
      label: 'Student',
      render: (row) => (
        <div className="min-w-40">
          <p className="font-semibold text-ink">{studentName(row.student)}</p>
          <p className="text-xs text-slate-500">{studentPhone(row.student)}</p>
        </div>
      )
    },
    { key: 'course', label: 'Course', render: (row) => <TitleBlock title={displayTitle(row.course, 'Course')} /> },
    { key: 'module', label: 'Module', render: (row) => <TitleBlock title={displayTitle(row.examAttempt?.module, '-')} /> },
    { key: 'chapter', label: 'Chapter', render: (row) => <TitleBlock title={displayTitle(row.examAttempt?.chapter, '-')} /> },
    { key: 'score', label: 'Score', render: (row) => `${row.score} / ${row.totalMarks}` },
    { key: 'percentage', label: 'Percentage', render: (row) => formatPercentage(row.percentage) },
    { key: 'status', label: 'Status', render: (row) => <ResultBadge status={row.status} /> },
    { key: 'submittedAt', label: 'Submitted', render: (row) => formatDateTime(row.submittedAt) }
  ];

  return (
    <div className="space-y-5">
      <section>
        <h2 className="text-2xl font-bold text-ink">Exam Results</h2>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
          Review submitted Student exam results and course performance.
        </p>
        <p className="mt-2 rounded-md bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-700">
          Results are calculated by the server and cannot be edited from this page.
        </p>
      </section>

      {error ? <div className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div> : null}

      <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid gap-3 md:grid-cols-4">
          <Field label="Student">
            <select value={filters.studentId} onChange={(event) => updateFilter('studentId', event.target.value)} disabled={loading.filters}>
              <option value="">All Students</option>
              {students.map((student) => (
                <option key={student._id || student.id} value={student._id || student.id}>
                  {student.name || 'Unnamed'}{student.phone ? ` - ${student.phone}` : ''}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Course">
            <select value={filters.courseId} onChange={(event) => updateFilter('courseId', event.target.value)} disabled={loading.filters}>
              <option value="">All Courses</option>
              {courses.map((course) => (
                <option key={course._id || course.id} value={course._id || course.id}>
                  {course.title || course.name || 'Untitled course'}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Status">
            <select value={filters.status} onChange={(event) => updateFilter('status', event.target.value)}>
              <option value="">All</option>
              <option value="Passed">Passed</option>
              <option value="Failed">Failed</option>
            </select>
          </Field>
          <div className="flex items-end">
            <button
              type="button"
              onClick={resetFilters}
              className="w-full rounded-md bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-200"
            >
              Reset Filters
            </button>
          </div>
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard label="Results shown" value={summary.shown} helper="Current filtered page" />
        <SummaryCard label="Passed shown" value={summary.passed} helper="Current filtered page" />
        <SummaryCard label="Failed shown" value={summary.failed} helper="Current filtered page" />
        <SummaryCard label="Average shown" value={formatPercentage(summary.average)} helper="Current filtered page" />
      </section>

      <section className="space-y-3">
        {loading.results ? (
          <div className="rounded-lg border border-slate-200 bg-white p-6 text-sm text-slate-500 shadow-sm">Loading results...</div>
        ) : (
          <CrudTable
            columns={columns}
            rows={results}
            renderActions={(row) => (
              <button
                type="button"
                onClick={() => openDetail(row.id)}
                disabled={loading.detail}
                className="rounded-md bg-brand px-3 py-1.5 font-medium text-white hover:bg-teal-800 disabled:opacity-60"
              >
                View Details
              </button>
            )}
          />
        )}
        <Pagination pagination={pagination} loading={loading.results} onPageChange={changePage} />
      </section>

      {detail ? (
        <section
          ref={detailPanelRef}
          tabIndex={-1}
          className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm outline-none focus:ring-2 focus:ring-brand/40"
        >
          <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h3 className="text-lg font-bold text-ink">Result Details</h3>
              <p className="text-sm text-slate-500">Read-only server-calculated exam result.</p>
            </div>
            <button
              type="button"
              onClick={() => setDetail(null)}
              className="rounded-md bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-200"
            >
              Close
            </button>
          </div>
          <div className="grid gap-3 text-sm md:grid-cols-2 xl:grid-cols-3">
            <DetailItem label="Student" value={`${studentName(detail.student)} (${studentPhone(detail.student)})`} />
            <DetailItem label="Course" value={displayTitle(detail.course, 'Course')} />
            <DetailItem label="Module" value={displayTitle(detail.examAttempt?.module, '-')} />
            <DetailItem label="Chapter" value={displayTitle(detail.examAttempt?.chapter, '-')} />
            <DetailItem label="Score" value={`${detail.score} / ${detail.totalMarks}`} />
            <DetailItem label="Percentage" value={formatPercentage(detail.percentage)} />
            <DetailItem label="Status" value={<ResultBadge status={detail.status} />} />
            <DetailItem label="Submitted" value={formatDateTime(detail.submittedAt)} />
            <DetailItem label="Attempt reference" value={detail.examAttempt?.id || '-'} />
            <DetailItem label="Attempt started" value={formatDateTime(detail.examAttempt?.startedAt)} />
            <DetailItem label="Attempt expiry" value={formatDateTime(detail.examAttempt?.expiresAt)} />
            <DetailItem label="Attempt submitted" value={formatDateTime(detail.examAttempt?.submittedAt)} />
          </div>
        </section>
      ) : null}
    </div>
  );
}

function Field({ label, children }) {
  return (
    <label className="block text-sm font-medium text-slate-700">
      <span className="mb-1 block">{label}</span>
      {children}
    </label>
  );
}

function SummaryCard({ label, value, helper }) {
  return (
    <article className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-2 text-2xl font-bold text-ink">{value}</p>
      <p className="mt-1 text-xs text-slate-500">{helper}</p>
    </article>
  );
}

function TitleBlock({ title }) {
  return <span className="block max-w-48 truncate" title={title}>{title}</span>;
}

function DetailItem({ label, value }) {
  return (
    <div className="rounded-md bg-slate-50 p-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <div className="mt-1 break-words font-medium text-slate-800">{value}</div>
    </div>
  );
}

function ResultBadge({ status }) {
  const passed = status === 'Passed';
  return (
    <span className={`inline-flex rounded-md px-2 py-1 text-xs font-semibold ${passed ? 'bg-teal-50 text-teal-800' : 'bg-red-50 text-red-700'}`}>
      {status || '-'}
    </span>
  );
}

function Pagination({ pagination, loading, onPageChange }) {
  const page = Number(pagination.page || 1);
  const pages = Number(pagination.pages || 1);
  const total = Number(pagination.total || 0);
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600 shadow-sm sm:flex-row sm:items-center sm:justify-between">
      <span>Page {page} of {pages} {total ? `- ${total} total` : ''}</span>
      <div className="flex gap-2">
        <button
          type="button"
          disabled={loading || page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="rounded-md bg-slate-100 px-3 py-2 font-semibold text-slate-700 hover:bg-slate-200 disabled:opacity-50"
        >
          Previous
        </button>
        <button
          type="button"
          disabled={loading || page >= pages}
          onClick={() => onPageChange(page + 1)}
          className="rounded-md bg-slate-100 px-3 py-2 font-semibold text-slate-700 hover:bg-slate-200 disabled:opacity-50"
        >
          Next
        </button>
      </div>
    </div>
  );
}

function normalizeResultRow(result) {
  return {
    ...result,
    _id: result?.id,
    id: result?.id
  };
}

function normalizePagination(pagination, shown, filters) {
  if (!pagination) {
    return { page: filters.page, limit: filters.limit, total: shown, pages: filters.page };
  }
  return {
    page: Number(pagination.page || filters.page || 1),
    limit: Number(pagination.limit || filters.limit || 20),
    total: Number(pagination.total || 0),
    pages: Math.max(Number(pagination.pages || 1), 1)
  };
}

function displayTitle(value, fallback) {
  if (!value) return fallback;
  if (typeof value === 'string') return value || fallback;
  return value.title || value.name || fallback;
}

function studentName(student) {
  if (!student || typeof student !== 'object') return 'Student';
  return student.name || 'Student';
}

function studentPhone(student) {
  if (!student || typeof student !== 'object') return '-';
  return student.phone || '-';
}

function formatPercentage(value) {
  const number = Number(value || 0);
  return `${number.toFixed(1)}%`;
}

function formatDateTime(value) {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleString();
}
