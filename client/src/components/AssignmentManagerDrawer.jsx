import React, { useEffect, useMemo, useState } from 'react';
import {
  createNoteAssignments,
  createQuestionAssignments,
  listCurriculumOptions,
  listNoteAssignments,
  listQuestionAssignments,
  removeNoteAssignment,
  removeQuestionAssignment,
  setNoteAssignmentActive,
  setQuestionAssignmentActive
} from '../api/sharedCurriculum.js';

const getId = (value) => value?.id || value?._id || value || '';

export default function AssignmentManagerDrawer({ content, kind, courses, onClose, onChanged }) {
  const [rows, setRows] = useState([]);
  const [curriculum, setCurriculum] = useState([]);
  const [picker, setPicker] = useState({ course: '', subject: '', chapter: '' });
  const [pending, setPending] = useState([]);
  const [search, setSearch] = useState('');
  const [courseFilter, setCourseFilter] = useState('');
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const data = kind === 'question' ? await listQuestionAssignments(content._id || content.id) : await listNoteAssignments(content._id || content.id);
    setRows(Array.isArray(data.assignments) ? data.assignments : []);
  };

  useEffect(() => { load().catch((error) => setMessage({ error: true, text: error.message })); }, [content, kind]);
  useEffect(() => {
    if (!picker.course) return setCurriculum([]);
    listCurriculumOptions(picker.course)
      .then((data) => setCurriculum(Array.isArray(data.options) ? data.options : []))
      .catch((error) => setMessage({ error: true, text: error.message }));
  }, [picker.course]);

  const subjects = useMemo(() => {
    const map = new Map();
    curriculum.forEach((item) => item.subject && map.set(getId(item.subject), item.subject));
    return [...map.values()];
  }, [curriculum]);
  const chapters = curriculum.filter((item) => getId(item.subject) === picker.subject).map((item) => item.chapter).filter(Boolean);
  const visibleRows = rows.filter((row) => {
    const haystack = `${row.course?.title || row.course?.name || ''} ${row.subject?.title || ''} ${row.chapter?.title || ''}`.toLowerCase();
    return (!search || haystack.includes(search.toLowerCase())) && (!courseFilter || getId(row.course) === courseFilter);
  });

  const close = () => {
    if (pending.length && !window.confirm('Discard unsaved assignment locations?')) return;
    onClose();
  };
  const addPending = () => {
    if (!picker.course || !picker.subject || !picker.chapter) return setMessage({ error: true, text: 'Select a course, subject, and chapter.' });
    const key = `${picker.course}:${picker.subject}:${picker.chapter}`;
    const duplicate = [...rows, ...pending].some((row) => `${getId(row.course)}:${getId(row.subject)}:${getId(row.chapter)}` === key);
    if (duplicate) return setMessage({ error: true, text: 'This assignment already exists. Reactivate it if it is inactive.' });
    setPending((current) => [...current, { ...picker, key }]);
    setMessage(null);
  };
  const savePending = async () => {
    if (!pending.length) return;
    setBusy(true);
    try {
      const payload = pending.map(({ course, subject, chapter }) => ({ course, subject, chapter }));
      const result = kind === 'question'
        ? await createQuestionAssignments(content._id || content.id, payload)
        : await createNoteAssignments(content._id || content.id, payload);
      setPending([]);
      await load();
      onChanged();
      setMessage({ text: `${result.summary?.created || 0} assignment(s) added; ${result.summary?.duplicatesSkipped || 0} duplicate(s) skipped.` });
    } catch (error) {
      setMessage({ error: true, text: error.message });
    } finally {
      setBusy(false);
    }
  };
  const setActive = async (row, active) => {
    setBusy(true);
    try {
      if (active) {
        if (kind === 'question') await setQuestionAssignmentActive(row._id, true);
        else await setNoteAssignmentActive(row._id, true);
      } else if (kind === 'question') await removeQuestionAssignment(row._id);
      else await removeNoteAssignment(row._id);
      await load();
      onChanged();
      setMessage({ text: active ? 'Assignment reactivated.' : 'Assignment deactivated. Central content was retained.' });
    } catch (error) {
      setMessage({ error: true, text: error.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/45" role="dialog" aria-modal="true" aria-label="Manage content assignments">
      <section className="h-full w-full max-w-3xl overflow-y-auto bg-white p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b pb-4">
          <div><p className="text-xs font-bold uppercase tracking-wide text-teal-700">Used In / Manage Assignments</p><h2 className="text-xl font-bold text-slate-900">{content.questionText || content.title}</h2></div>
          <button type="button" className="rounded-md bg-slate-100 px-3 py-2 font-semibold" onClick={close}>Close</button>
        </div>
        {message ? <div className={`my-4 rounded-md p-3 text-sm ${message.error ? 'bg-red-50 text-red-800' : 'bg-emerald-50 text-emerald-800'}`}>{message.text}</div> : null}
        <div className="my-5 rounded-lg border border-slate-200 p-4">
          <h3 className="mb-3 font-bold">Add locations</h3>
          <div className="grid gap-3 md:grid-cols-3">
            <select value={picker.course} onChange={(e) => setPicker({ course: e.target.value, subject: '', chapter: '' })}><option value="">Course</option>{courses.map((course) => <option key={course._id || course.id} value={course._id || course.id}>{course.title || course.name}</option>)}</select>
            <select value={picker.subject} disabled={!picker.course} onChange={(e) => setPicker((current) => ({ ...current, subject: e.target.value, chapter: '' }))}><option value="">Subject</option>{subjects.map((subject) => <option key={getId(subject)} value={getId(subject)}>{subject.title}</option>)}</select>
            <select value={picker.chapter} disabled={!picker.subject} onChange={(e) => setPicker((current) => ({ ...current, chapter: e.target.value }))}><option value="">Chapter</option>{chapters.map((chapter) => <option key={getId(chapter)} value={getId(chapter)}>{chapter.title}</option>)}</select>
          </div>
          <button type="button" className="mt-3 rounded-md bg-slate-800 px-3 py-2 text-sm font-semibold text-white" onClick={addPending}>Add location</button>
          {pending.map((row, index) => <div key={row.key} className="mt-2 flex justify-between rounded bg-amber-50 p-2 text-sm"><span>Unsaved: {row.key}</span><button type="button" className="font-semibold text-red-700" onClick={() => setPending((current) => current.filter((_, i) => i !== index))}>Remove</button></div>)}
          {pending.length ? <button type="button" disabled={busy} className="mt-3 rounded-md bg-teal-700 px-4 py-2 font-semibold text-white disabled:opacity-50" onClick={savePending}>Save {pending.length} assignment(s)</button> : null}
        </div>
        <div className="grid gap-3 border-b pb-4 md:grid-cols-2">
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search course, subject, or chapter" />
          <select value={courseFilter} onChange={(e) => setCourseFilter(e.target.value)}><option value="">All courses</option>{courses.map((course) => <option key={course._id || course.id} value={course._id || course.id}>{course.title || course.name}</option>)}</select>
        </div>
        <div className="mt-4 space-y-3">
          {visibleRows.map((row) => (
            <article key={row._id} className="rounded-lg border border-slate-200 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div><strong>{row.course?.title || row.course?.name}</strong><p className="text-sm text-slate-600">{row.subject?.title} → {row.chapter?.title}</p></div>
                <div className="flex items-center gap-2"><span className={`rounded-full px-2 py-1 text-xs font-bold ${row.active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'}`}>{row.active ? 'Active' : 'Inactive'}</span><button disabled={busy} type="button" className="rounded-md bg-slate-100 px-3 py-2 text-sm font-semibold disabled:opacity-50" onClick={() => setActive(row, !row.active)}>{row.active ? 'Deactivate' : 'Reactivate'}</button></div>
              </div>
            </article>
          ))}
          {!visibleRows.length ? <p className="rounded bg-slate-50 p-4 text-sm text-slate-600">No assignments match the current filters.</p> : null}
        </div>
      </section>
    </div>
  );
}
