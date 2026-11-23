import React, { useEffect, useMemo, useState } from 'react';
import {
  createExamMapping,
  deactivateExamMapping,
  getLegacyExamQuestionCount,
  listCurriculumOptions,
  listExamMappings,
  listLegacyExamChapters,
  listLegacyExamModules,
  updateExamMapping
} from '../api/sharedCurriculum.js';
import StatusBadge from './StatusBadge.jsx';

const blank = {
  courseId: '', subjectId: '', learningChapterId: '', moduleId: '', legacyChapterId: '', active: true
};

export default function ExamMappings({ courses }) {
  const [rows, setRows] = useState([]);
  const [filters, setFilters] = useState({ search: '', courseId: '', active: '', page: 1, limit: 20 });
  const [pagination, setPagination] = useState(null);
  const [form, setForm] = useState(blank);
  const [editingId, setEditingId] = useState('');
  const [curricula, setCurricula] = useState([]);
  const [modules, setModules] = useState([]);
  const [legacyChapters, setLegacyChapters] = useState([]);
  const [questionCount, setQuestionCount] = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });
  const [confirmDeactivate, setConfirmDeactivate] = useState('');

  useEffect(() => { loadRows(); }, [filters]);
  useEffect(() => {
    if (!form.courseId) {
      setCurricula([]); setModules([]); setLegacyChapters([]); setQuestionCount(null);
      return;
    }
    Promise.all([listCurriculumOptions(form.courseId), listLegacyExamModules(form.courseId)])
      .then(([curriculumData, moduleData]) => {
        setCurricula(curriculumData.options || []);
        setModules(moduleData.modules || []);
      })
      .catch((error) => show('error', error.message));
  }, [form.courseId]);
  useEffect(() => {
    if (!form.courseId || !form.moduleId) {
      setLegacyChapters([]); setQuestionCount(null);
      return;
    }
    listLegacyExamChapters(form.courseId, form.moduleId)
      .then((data) => setLegacyChapters(data.chapters || []))
      .catch((error) => show('error', error.message));
  }, [form.courseId, form.moduleId]);
  useEffect(() => {
    if (!form.courseId || !form.moduleId || !form.legacyChapterId) {
      setQuestionCount(null);
      return;
    }
    getLegacyExamQuestionCount(form.courseId, form.moduleId, form.legacyChapterId)
      .then((data) => setQuestionCount(data.activeQuestionCount))
      .catch((error) => show('error', error.message));
  }, [form.courseId, form.moduleId, form.legacyChapterId]);

  const selectedCurriculumId = useMemo(() => {
    const match = curricula.find((item) =>
      String(item.subject?.id) === String(form.subjectId) &&
      String(item.chapter?.id) === String(form.learningChapterId));
    return match?.curriculumId || '';
  }, [curricula, form.subjectId, form.learningChapterId]);

  async function loadRows() {
    setLoading(true);
    try {
      const data = await listExamMappings(filters);
      setRows(data.mappings || []);
      setPagination(data.pagination || null);
    } catch (error) {
      show('error', error.message);
    } finally {
      setLoading(false);
    }
  }

  function show(type, text) {
    setMessage({ type, text });
  }

  function reset() {
    setEditingId('');
    setForm(blank);
    setQuestionCount(null);
    setConfirmDeactivate('');
  }

  function selectCurriculum(curriculumId) {
    const item = curricula.find((row) => String(row.curriculumId) === String(curriculumId));
    setForm((current) => ({
      ...current,
      subjectId: item?.subject?.id || '',
      learningChapterId: item?.chapter?.id || ''
    }));
  }

  async function submit(event) {
    event.preventDefault();
    if (!form.courseId || !form.subjectId || !form.learningChapterId || !form.moduleId || !form.legacyChapterId) {
      return show('error', 'Select every canonical and legacy location field.');
    }
    if (form.active && questionCount < 1) return show('error', 'An active mapping requires at least one active legacy Question.');
    setSaving(true);
    try {
      if (editingId) await updateExamMapping(editingId, form);
      else await createExamMapping(form);
      show('success', editingId ? 'Exam mapping updated.' : 'Exam mapping created.');
      reset();
      await loadRows();
    } catch (error) {
      show('error', error.message);
    } finally {
      setSaving(false);
    }
  }

  function edit(row) {
    setEditingId(row.id);
    setForm({
      courseId: row.course.id,
      subjectId: row.subject.id,
      learningChapterId: row.learningChapter.id,
      moduleId: row.module.id,
      legacyChapterId: row.legacyChapter.id,
      active: row.active
    });
    setQuestionCount(row.activeQuestionCount);
    setConfirmDeactivate('');
  }

  async function deactivate(row) {
    if (confirmDeactivate !== row.id) {
      setConfirmDeactivate(row.id);
      return;
    }
    setSaving(true);
    try {
      await deactivateExamMapping(row.id);
      show('success', 'Exam mapping deactivated.');
      setConfirmDeactivate('');
      await loadRows();
    } catch (error) {
      show('error', error.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="space-y-4">
      {message.text ? <div className={`rounded-md px-3 py-2 text-sm ${message.type === 'success' ? 'bg-teal-50 text-teal-800' : 'bg-red-50 text-red-700'}`}>{message.text}</div> : null}
      <div className="grid gap-3 rounded-lg border border-slate-200 bg-white p-4 shadow-sm md:grid-cols-4">
        <label className="block md:col-span-2"><span className="mb-1 block text-sm font-semibold text-slate-700">Search</span><input value={filters.search} onChange={(e) => setFilters((current) => ({ ...current, search: e.target.value, page: 1 }))} placeholder="Course, subject, chapter, or module" /></label>
        <Select label="Filter Course" value={filters.courseId} onChange={(value) => setFilters((current) => ({ ...current, courseId: value, page: 1 }))} options={courses.map(courseOption)} any />
        <Select label="Status" value={filters.active} onChange={(value) => setFilters((current) => ({ ...current, active: value, page: 1 }))} options={[{ id: 'true', title: 'Active' }, { id: 'false', title: 'Inactive' }]} any />
      </div>

      <form onSubmit={submit} className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div><h3 className="text-lg font-bold text-ink">{editingId ? 'Edit Exam Mapping' : 'Create Exam Mapping'}</h3><p className="text-sm text-slate-500">Mappings are explicit. Names and sequence are never used to infer a match.</p></div>
          {editingId ? <button type="button" className="rounded-md bg-slate-100 px-3 py-2 text-sm font-semibold" onClick={reset}>Cancel</button> : null}
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Select label="Course" required value={form.courseId} onChange={(value) => setForm({ ...blank, courseId: value, active: form.active })} options={courses.map(courseOption)} />
          <Select label="Canonical Subject → Chapter" required value={selectedCurriculumId} onChange={selectCurriculum} options={curricula.map((item) => ({ id: item.curriculumId, title: `${item.subject.title} → ${item.chapter.title}` }))} />
          <Select label="Course Module" required value={form.moduleId} onChange={(value) => setForm((current) => ({ ...current, moduleId: value, legacyChapterId: '' }))} options={modules} />
          <Select label="Legacy Chapter" required value={form.legacyChapterId} onChange={(value) => setForm((current) => ({ ...current, legacyChapterId: value }))} options={legacyChapters} />
          <div className={`rounded-md border px-3 py-2 text-sm ${questionCount > 0 ? 'border-teal-200 bg-teal-50 text-teal-800' : 'border-amber-200 bg-amber-50 text-amber-800'}`}>
            <span className="block text-xs font-bold uppercase tracking-wide">Active legacy Questions</span>
            <strong>{questionCount === null ? 'Select a legacy Chapter' : questionCount}</strong>
          </div>
          <label className="flex items-center gap-2 rounded-md border border-slate-200 px-3 py-2 text-sm font-semibold"><input className="w-auto" type="checkbox" checked={form.active} onChange={(e) => setForm((current) => ({ ...current, active: e.target.checked }))} />Active</label>
        </div>
        <button disabled={saving} className="mt-4 rounded-md bg-brand px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">{saving ? 'Saving...' : editingId ? 'Update Mapping' : 'Create Mapping'}</button>
      </form>

      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-sm">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500"><tr><th className="px-4 py-3">Course</th><th className="px-4 py-3">Canonical</th><th className="px-4 py-3">Legacy Exam</th><th className="px-4 py-3">Questions</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Actions</th></tr></thead>
          <tbody className="divide-y divide-slate-100">
            {!loading && rows.length === 0 ? <tr><td colSpan="6" className="px-4 py-8 text-center text-slate-500">No exam mappings found.</td></tr> : null}
            {rows.map((row) => <tr key={row.id}>
              <td className="px-4 py-3">{row.course.title}</td>
              <td className="px-4 py-3">{row.subject.title} → {row.learningChapter.title}</td>
              <td className="px-4 py-3">{row.module.title} → {row.legacyChapter.title}</td>
              <td className="px-4 py-3"><StatusBadge>{row.activeQuestionCount} active</StatusBadge></td>
              <td className="px-4 py-3"><StatusBadge>{row.active ? 'Active' : 'Inactive'}</StatusBadge></td>
              <td className="px-4 py-3 text-right"><button type="button" className="mr-2 rounded-md bg-slate-100 px-3 py-1.5 font-medium" onClick={() => edit(row)}>Edit</button><button type="button" disabled={saving || !row.active} className="rounded-md bg-red-50 px-3 py-1.5 font-medium text-red-700 disabled:opacity-40" onClick={() => deactivate(row)}>{confirmDeactivate === row.id ? 'Confirm Deactivate' : 'Deactivate'}</button></td>
            </tr>)}
          </tbody>
        </table>
      </div>
      {pagination?.totalPages > 1 ? <div className="flex justify-end gap-3"><button type="button" disabled={pagination.page <= 1} onClick={() => setFilters((current) => ({ ...current, page: current.page - 1 }))}>Previous</button><span>Page {pagination.page} of {pagination.totalPages}</span><button type="button" disabled={pagination.page >= pagination.totalPages} onClick={() => setFilters((current) => ({ ...current, page: current.page + 1 }))}>Next</button></div> : null}
    </section>
  );
}

function Select({ label, value, onChange, options, required = false, any = false }) {
  return <label className="block"><span className="mb-1 block text-sm font-semibold text-slate-700">{label}{required ? <span className="ml-1 text-red-600">*</span> : null}</span><select value={value} onChange={(e) => onChange(e.target.value)}><option value="">{any ? 'Any' : 'Select...'}</option>{options.map((option) => <option key={option.id} value={option.id}>{option.title}</option>)}</select></label>;
}

function courseOption(course) {
  return { id: course._id || course.id, title: course.title || course.name || 'Course' };
}
