import React, { useEffect, useMemo, useState } from 'react';
import { api } from '../api/client.js';
import {
  archiveChapter,
  archiveModule,
  archiveNote,
  archiveQuestion,
  createChapter,
  createModule,
  createNote,
  createQuestion,
  getQuestion,
  listChapters,
  listModules,
  listNotes,
  listQuestions,
  updateChapter,
  updateModule,
  updateNote,
  updateQuestion
} from '../api/learningContent.js';
import CrudTable from '../components/CrudTable.jsx';
import StatusBadge from '../components/StatusBadge.jsx';

const tabs = [
  { id: 'modules', label: 'Modules' },
  { id: 'chapters', label: 'Chapters' },
  { id: 'notes', label: 'Notes' },
  { id: 'questions', label: 'Questions' }
];

const emptyModuleForm = { title: '', description: '', order: 0, active: true };
const emptyChapterForm = { title: '', description: '', order: 0, active: true };
const emptyNoteForm = { title: '', content: '', order: 0, published: false };
const emptyQuestionForm = { questionText: '', options: ['', ''], correctOption: '', explanation: '', marks: 1, active: true };

export default function LearningContent() {
  const [courses, setCourses] = useState([]);
  const [courseId, setCourseId] = useState('');
  const [moduleId, setModuleId] = useState('');
  const [chapterId, setChapterId] = useState('');
  const [activeTab, setActiveTab] = useState('modules');
  const [modules, setModules] = useState([]);
  const [chapters, setChapters] = useState([]);
  const [notes, setNotes] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [forms, setForms] = useState({
    module: emptyModuleForm,
    chapter: emptyChapterForm,
    note: emptyNoteForm,
    question: emptyQuestionForm
  });
  const [editing, setEditing] = useState({ type: '', id: '' });
  const [confirmArchive, setConfirmArchive] = useState({ type: '', id: '' });
  const [loading, setLoading] = useState({ courses: true, modules: false, chapters: false, notes: false, questions: false });
  const [submitting, setSubmitting] = useState('');
  const [message, setMessage] = useState({ type: '', text: '' });

  useEffect(() => {
    api('/courses')
      .then((rows) => setCourses(rows.filter((course) => course.status !== 'Inactive' && course.active !== false)))
      .catch((err) => setMessage({ type: 'error', text: err.message }))
      .finally(() => setLoading((current) => ({ ...current, courses: false })));
  }, []);

  useEffect(() => {
    resetEditing();
    setModuleId('');
    setChapterId('');
    setModules([]);
    setChapters([]);
    setNotes([]);
    setQuestions([]);
    if (courseId) loadModules(courseId);
  }, [courseId]);

  useEffect(() => {
    resetEditing();
    setChapterId('');
    setChapters([]);
    setNotes([]);
    setQuestions([]);
    if (courseId && moduleId) loadChapters(courseId, moduleId);
  }, [moduleId]);

  useEffect(() => {
    resetEditing();
    setNotes([]);
    setQuestions([]);
    if (courseId && moduleId && chapterId) {
      loadNotes(courseId, moduleId, chapterId);
      loadQuestions(courseId, moduleId, chapterId);
    }
  }, [chapterId]);

  const selectedCourse = courses.find((course) => course._id === courseId);
  const selectedModule = modules.find((module) => module.id === moduleId);
  const selectedChapter = chapters.find((chapter) => chapter.id === chapterId);
  const activeModules = modules.filter((module) => module.active);
  const moduleOptions = [...modules].sort((a, b) => Number(b.active) - Number(a.active) || a.title.localeCompare(b.title));
  const moduleScopedChapters = chapters.filter((chapter) => !moduleId || getRefId(chapter.module) === moduleId);

  async function loadModules(nextCourseId = courseId) {
    if (!nextCourseId) return;
    setLoading((current) => ({ ...current, modules: true }));
    try {
      const data = await listModules({ courseId: nextCourseId });
      setModules(normalizeRows(data.modules));
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setLoading((current) => ({ ...current, modules: false }));
    }
  }

  async function loadChapters(nextCourseId = courseId, nextModuleId = moduleId) {
    if (!nextCourseId) return;
    setLoading((current) => ({ ...current, chapters: true }));
    try {
      const data = await listChapters({ courseId: nextCourseId, moduleId: nextModuleId });
      setChapters(normalizeRows(data.chapters));
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setLoading((current) => ({ ...current, chapters: false }));
    }
  }

  async function loadNotes(nextCourseId = courseId, nextModuleId = moduleId, nextChapterId = chapterId) {
    if (!nextCourseId || !nextModuleId || !nextChapterId) return;
    setLoading((current) => ({ ...current, notes: true }));
    try {
      const data = await listNotes({ courseId: nextCourseId, moduleId: nextModuleId, chapterId: nextChapterId });
      setNotes(normalizeRows(data.notes));
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setLoading((current) => ({ ...current, notes: false }));
    }
  }

  async function loadQuestions(nextCourseId = courseId, nextModuleId = moduleId, nextChapterId = chapterId) {
    if (!nextCourseId || !nextModuleId || !nextChapterId) return;
    setLoading((current) => ({ ...current, questions: true }));
    try {
      const data = await listQuestions({ courseId: nextCourseId, moduleId: nextModuleId, chapterId: nextChapterId, limit: 100 });
      setQuestions(normalizeRows(data.questions));
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setLoading((current) => ({ ...current, questions: false }));
    }
  }

  function resetEditing() {
    setEditing({ type: '', id: '' });
    setConfirmArchive({ type: '', id: '' });
    setForms({ module: emptyModuleForm, chapter: emptyChapterForm, note: emptyNoteForm, question: emptyQuestionForm });
  }

  async function handleModuleSubmit(event) {
    event.preventDefault();
    if (!courseId) return setMessage({ type: 'error', text: 'Select a course first.' });
    const title = forms.module.title.trim();
    if (!title) return setMessage({ type: 'error', text: 'Module title is required.' });
    setSubmitting('module');
    try {
      const payload = { title, description: forms.module.description, order: Number(forms.module.order || 0), active: forms.module.active };
      if (editing.type === 'module') await updateModule(editing.id, payload);
      else await createModule({ courseId, ...payload });
      setMessage({ type: 'success', text: editing.type === 'module' ? 'Module updated.' : 'Module created.' });
      resetEditing();
      await loadModules();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setSubmitting('');
    }
  }

  async function handleChapterSubmit(event) {
    event.preventDefault();
    if (!courseId || !moduleId) return setMessage({ type: 'error', text: 'Select a course and module first.' });
    const title = forms.chapter.title.trim();
    if (!title) return setMessage({ type: 'error', text: 'Chapter title is required.' });
    setSubmitting('chapter');
    try {
      const payload = { title, description: forms.chapter.description, order: Number(forms.chapter.order || 0), active: forms.chapter.active };
      if (editing.type === 'chapter') await updateChapter(editing.id, payload);
      else await createChapter({ courseId, moduleId, ...payload });
      setMessage({ type: 'success', text: editing.type === 'chapter' ? 'Chapter updated.' : 'Chapter created.' });
      resetEditing();
      await loadChapters();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setSubmitting('');
    }
  }

  async function handleNoteSubmit(event) {
    event.preventDefault();
    if (!courseId || !moduleId || !chapterId) return setMessage({ type: 'error', text: 'Select a course, module and chapter first.' });
    const title = forms.note.title.trim();
    const content = forms.note.content.trim();
    if (!title || !content) return setMessage({ type: 'error', text: 'Note title and content are required.' });
    setSubmitting('note');
    try {
      const payload = { title, content, order: Number(forms.note.order || 0), published: forms.note.published };
      if (editing.type === 'note') await updateNote(editing.id, payload);
      else await createNote({ courseId, moduleId, chapterId, ...payload });
      setMessage({ type: 'success', text: editing.type === 'note' ? 'Note updated.' : 'Note created.' });
      resetEditing();
      await loadNotes();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setSubmitting('');
    }
  }

  async function handleQuestionSubmit(event) {
    event.preventDefault();
    if (!courseId || !moduleId || !chapterId) return setMessage({ type: 'error', text: 'Select a course, module and chapter first.' });
    const validation = validateQuestionForm(forms.question);
    if (validation) return setMessage({ type: 'error', text: validation });
    setSubmitting('question');
    try {
      const payload = {
        questionText: forms.question.questionText.trim(),
        options: forms.question.options.map((option) => option.trim()),
        correctOption: Number(forms.question.correctOption),
        explanation: forms.question.explanation.trim(),
        marks: Number(forms.question.marks || 1),
        active: forms.question.active
      };
      if (editing.type === 'question') await updateQuestion(editing.id, payload);
      else await createQuestion({ courseId, moduleId, chapterId, ...payload });
      setMessage({ type: 'success', text: editing.type === 'question' ? 'Question updated.' : 'Question created.' });
      resetEditing();
      await loadQuestions();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setSubmitting('');
    }
  }

  async function archiveRecord(type, id) {
    if (confirmArchive.type !== type || confirmArchive.id !== id) {
      setConfirmArchive({ type, id });
      return;
    }
    setSubmitting(`archive-${type}`);
    try {
      if (type === 'module') await archiveModule(id);
      if (type === 'chapter') await archiveChapter(id);
      if (type === 'note') await archiveNote(id);
      if (type === 'question') await archiveQuestion(id);
      setMessage({ type: 'success', text: `${labelFor(type)} archived.` });
      setConfirmArchive({ type: '', id: '' });
      if (type === 'module') await loadModules();
      if (type === 'chapter') await loadChapters();
      if (type === 'note') await loadNotes();
      if (type === 'question') await loadQuestions();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setSubmitting('');
    }
  }

  async function editRecord(type, row) {
    setConfirmArchive({ type: '', id: '' });
    setEditing({ type, id: row.id });
    if (type === 'module') setForms((current) => ({ ...current, module: pickModule(row) }));
    if (type === 'chapter') setForms((current) => ({ ...current, chapter: pickChapter(row) }));
    if (type === 'note') setForms((current) => ({ ...current, note: pickNote(row) }));
    if (type === 'question') {
      try {
        const data = await getQuestion(row.id);
        setForms((current) => ({ ...current, question: pickQuestion(normalizeRow(data.question)) }));
      } catch (err) {
        setMessage({ type: 'error', text: err.message });
      }
    }
  }

  return (
    <div className="space-y-5">
      <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-2xl font-bold text-ink">Learning Content</h2>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">Manage course modules, chapters, notes and exam questions.</p>
      </section>

      {message.text && <div className={`rounded-md px-3 py-2 text-sm ${message.type === 'success' ? 'bg-teal-50 text-teal-800' : 'bg-red-50 text-red-700'}`}>{message.text}</div>}

      <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
        <label className="block">
          <span className="mb-1 block text-sm font-semibold text-slate-700">Course <span className="text-red-600">*</span></span>
          <select value={courseId} disabled={loading.courses} onChange={(event) => setCourseId(event.target.value)}>
            <option value="">{loading.courses ? 'Loading courses...' : 'Select course'}</option>
            {courses.map((course) => <option key={course._id} value={course._id}>{course.title || course.name}</option>)}
          </select>
        </label>
        {selectedCourse && <p className="mt-2 text-sm text-slate-500">Selected: <strong>{selectedCourse.title || selectedCourse.name}</strong></p>}
      </section>

      <div className="flex gap-2 overflow-x-auto rounded-lg border border-slate-200 bg-white p-2 shadow-sm" role="tablist" aria-label="Learning content sections">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`whitespace-nowrap rounded-md px-4 py-2 text-sm font-semibold ${activeTab === tab.id ? 'bg-brand text-white' : 'bg-slate-50 text-slate-700 hover:bg-slate-100'}`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {!courseId ? <EmptyState text="Select a course to manage learning content." /> : null}
      {courseId && activeTab === 'modules' && renderModules()}
      {courseId && activeTab === 'chapters' && renderChapters()}
      {courseId && activeTab === 'notes' && renderNotes()}
      {courseId && activeTab === 'questions' && renderQuestions()}
    </div>
  );

  function renderModules() {
    return (
      <section className="space-y-4">
        <LearningForm title={editing.type === 'module' ? 'Edit Module' : 'Create Module'} onSubmit={handleModuleSubmit} onCancel={resetEditing} editing={editing.type === 'module'} submitting={submitting === 'module'} submitLabel={editing.type === 'module' ? 'Update Module' : 'Create Module'}>
          <ReadOnlyField label="Course" value={selectedCourse?.title || selectedCourse?.name} />
          <Field label="Title" required><input value={forms.module.title} onChange={(e) => setForms({ ...forms, module: { ...forms.module, title: e.target.value } })} /></Field>
          <Field label="Description"><textarea value={forms.module.description} onChange={(e) => setForms({ ...forms, module: { ...forms.module, description: e.target.value } })} /></Field>
          <Field label="Order"><input type="number" value={forms.module.order} onChange={(e) => setForms({ ...forms, module: { ...forms.module, order: e.target.value } })} /></Field>
          <CheckboxField label="Active" checked={forms.module.active} onChange={(checked) => setForms({ ...forms, module: { ...forms.module, active: checked } })} />
        </LearningForm>
        {loading.modules ? <LoadingState /> : (
          <CrudTable
            columns={[
              { key: 'title', label: 'Title' },
              { key: 'description', label: 'Description', render: (row) => <PreviewText text={row.description} /> },
              { key: 'order', label: 'Order' },
              { key: 'active', label: 'Status', render: (row) => <StatusBadge>{row.active ? 'Active' : 'Inactive'}</StatusBadge> }
            ]}
            rows={modules}
            onEdit={(row) => editRecord('module', row)}
            renderActions={(row) => archiveButton('module', row)}
          />
        )}
      </section>
    );
  }

  function renderChapters() {
    return (
      <section className="space-y-4">
        <HierarchySelectors showModule />
        {!moduleId ? <EmptyState text="Select a module to manage chapters." /> : (
          <>
            <LearningForm title={editing.type === 'chapter' ? 'Edit Chapter' : 'Create Chapter'} onSubmit={handleChapterSubmit} onCancel={resetEditing} editing={editing.type === 'chapter'} submitting={submitting === 'chapter'} submitLabel={editing.type === 'chapter' ? 'Update Chapter' : 'Create Chapter'}>
              <ReadOnlyField label="Module" value={selectedModule?.title} />
              <Field label="Title" required><input value={forms.chapter.title} onChange={(e) => setForms({ ...forms, chapter: { ...forms.chapter, title: e.target.value } })} /></Field>
              <Field label="Description"><textarea value={forms.chapter.description} onChange={(e) => setForms({ ...forms, chapter: { ...forms.chapter, description: e.target.value } })} /></Field>
              <Field label="Order"><input type="number" value={forms.chapter.order} onChange={(e) => setForms({ ...forms, chapter: { ...forms.chapter, order: e.target.value } })} /></Field>
              <CheckboxField label="Active" checked={forms.chapter.active} onChange={(checked) => setForms({ ...forms, chapter: { ...forms.chapter, active: checked } })} />
            </LearningForm>
            {loading.chapters ? <LoadingState /> : <CrudTable columns={chapterColumns()} rows={moduleScopedChapters} onEdit={(row) => editRecord('chapter', row)} renderActions={(row) => archiveButton('chapter', row)} />}
          </>
        )}
      </section>
    );
  }

  function renderNotes() {
    return (
      <section className="space-y-4">
        <HierarchySelectors showModule showChapter />
        {!chapterId ? <EmptyState text="Select a chapter to manage notes." /> : (
          <>
            <LearningForm title={editing.type === 'note' ? 'Edit Note' : 'Create Note'} onSubmit={handleNoteSubmit} onCancel={resetEditing} editing={editing.type === 'note'} submitting={submitting === 'note'} submitLabel={editing.type === 'note' ? 'Update Note' : 'Create Note'}>
              <ReadOnlyField label="Chapter" value={selectedChapter?.title} />
              <Field label="Title" required><input value={forms.note.title} maxLength={180} onChange={(e) => setForms({ ...forms, note: { ...forms.note, title: e.target.value } })} /></Field>
              <Field label="Content" required className="sm:col-span-2"><textarea rows={8} maxLength={50000} value={forms.note.content} onChange={(e) => setForms({ ...forms, note: { ...forms.note, content: e.target.value } })} /></Field>
              <Field label="Order"><input type="number" value={forms.note.order} onChange={(e) => setForms({ ...forms, note: { ...forms.note, order: e.target.value } })} /></Field>
              <CheckboxField label="Published" checked={forms.note.published} onChange={(checked) => setForms({ ...forms, note: { ...forms.note, published: checked } })} />
              <p className="text-xs text-slate-500 sm:col-span-2">{forms.note.content.length}/50000 characters. Content is previewed as plain text only.</p>
            </LearningForm>
            {loading.notes ? <LoadingState /> : (
              <CrudTable
                columns={[
                  { key: 'title', label: 'Title' },
                  { key: 'content', label: 'Preview', render: (row) => <PreviewText text={row.content} /> },
                  { key: 'order', label: 'Order' },
                  { key: 'published', label: 'Status', render: (row) => <StatusBadge>{row.published ? 'Published' : 'Draft'}</StatusBadge> }
                ]}
                rows={notes}
                onEdit={(row) => editRecord('note', row)}
                renderActions={(row) => archiveButton('note', row, 'Unpublish')}
              />
            )}
          </>
        )}
      </section>
    );
  }

  function renderQuestions() {
    return (
      <section className="space-y-4">
        <HierarchySelectors showModule showChapter />
        {!chapterId ? <EmptyState text="Select a chapter to manage questions." /> : (
          <>
            <LearningForm title={editing.type === 'question' ? 'Edit Question' : 'Create Question'} onSubmit={handleQuestionSubmit} onCancel={resetEditing} editing={editing.type === 'question'} submitting={submitting === 'question'} submitLabel={editing.type === 'question' ? 'Update Question' : 'Create Question'}>
              <ReadOnlyField label="Chapter" value={selectedChapter?.title} />
              <Field label="Question text" required className="sm:col-span-2"><textarea rows={4} maxLength={3000} value={forms.question.questionText} onChange={(e) => setForms({ ...forms, question: { ...forms.question, questionText: e.target.value } })} /></Field>
              <div className="space-y-2 sm:col-span-2">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-semibold text-slate-700">Options <span className="text-red-600">*</span></p>
                  <button type="button" disabled={forms.question.options.length >= 6} onClick={addOption} className="rounded-md bg-slate-100 px-3 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-200 disabled:opacity-50">Add Option</button>
                </div>
                {forms.question.options.map((option, index) => (
                  <div key={index} className="grid gap-2 sm:grid-cols-[1fr_auto]">
                    <input value={option} placeholder={`Option ${index + 1}`} onChange={(e) => updateOption(index, e.target.value)} />
                    <button type="button" disabled={forms.question.options.length <= 2} onClick={() => removeOption(index)} className="rounded-md bg-red-50 px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50">Remove</button>
                  </div>
                ))}
              </div>
              <Field label="Correct option" required>
                <select value={forms.question.correctOption} onChange={(e) => setForms({ ...forms, question: { ...forms.question, correctOption: e.target.value } })}>
                  <option value="">Select correct option</option>
                  {forms.question.options.map((option, index) => <option key={index} value={index}>{option.trim() || `Option ${index + 1}`}</option>)}
                </select>
              </Field>
              <Field label="Marks" required><input type="number" min="1" max="100" value={forms.question.marks} onChange={(e) => setForms({ ...forms, question: { ...forms.question, marks: e.target.value } })} /></Field>
              <Field label="Explanation" className="sm:col-span-2"><textarea rows={3} maxLength={5000} value={forms.question.explanation} onChange={(e) => setForms({ ...forms, question: { ...forms.question, explanation: e.target.value } })} /></Field>
              <CheckboxField label="Active" checked={forms.question.active} onChange={(checked) => setForms({ ...forms, question: { ...forms.question, active: checked } })} />
            </LearningForm>
            {loading.questions ? <LoadingState /> : (
              <CrudTable
                columns={[
                  { key: 'questionText', label: 'Question', render: (row) => <PreviewText text={row.questionText} /> },
                  { key: 'options', label: 'Options', render: (row) => row.options?.length || 0 },
                  { key: 'marks', label: 'Marks' },
                  { key: 'correctOption', label: 'Correct', render: (row) => optionLabel(row) },
                  { key: 'active', label: 'Status', render: (row) => <StatusBadge>{row.active ? 'Active' : 'Inactive'}</StatusBadge> }
                ]}
                rows={questions}
                onEdit={(row) => editRecord('question', row)}
                renderActions={(row) => archiveButton('question', row)}
              />
            )}
          </>
        )}
      </section>
    );
  }

  function HierarchySelectors({ showModule = false, showChapter = false }) {
    return (
      <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid gap-3 md:grid-cols-2">
          {showModule && (
            <Field label="Module" required>
              <select value={moduleId} onChange={(e) => setModuleId(e.target.value)}>
                <option value="">Select module</option>
                {moduleOptions.map((module) => <option key={module.id} value={module.id}>{module.title}{module.active ? '' : ' (Inactive)'}</option>)}
              </select>
              {activeModules.length === 0 && <span className="mt-1 block text-xs text-slate-500">No active modules yet. Inactive modules remain visible for existing content.</span>}
            </Field>
          )}
          {showChapter && (
            <Field label="Chapter" required>
              <select value={chapterId} disabled={!moduleId} onChange={(e) => setChapterId(e.target.value)}>
                <option value="">{moduleId ? 'Select chapter' : 'Select module first'}</option>
                {moduleScopedChapters.map((chapter) => <option key={chapter.id} value={chapter.id}>{chapter.title}{chapter.active ? '' : ' (Inactive)'}</option>)}
              </select>
            </Field>
          )}
        </div>
      </section>
    );
  }

  function archiveButton(type, row, label = 'Archive') {
    const confirming = confirmArchive.type === type && confirmArchive.id === row.id;
    return (
      <button type="button" onClick={() => archiveRecord(type, row.id)} className="ml-2 rounded-md bg-red-50 px-3 py-1.5 font-medium text-red-700 hover:bg-red-100">
        {confirming ? `Confirm ${label}` : label}
      </button>
    );
  }

  function addOption() {
    if (forms.question.options.length >= 6) return;
    setForms({ ...forms, question: { ...forms.question, options: [...forms.question.options, ''] } });
  }

  function updateOption(index, value) {
    const options = forms.question.options.map((option, optionIndex) => optionIndex === index ? value : option);
    const correctOption = forms.question.correctOption === '' || Number(forms.question.correctOption) < options.length ? forms.question.correctOption : '';
    setForms({ ...forms, question: { ...forms.question, options, correctOption } });
  }

  function removeOption(index) {
    if (forms.question.options.length <= 2) return;
    const options = forms.question.options.filter((_, optionIndex) => optionIndex !== index);
    const currentCorrect = forms.question.correctOption === '' ? '' : Number(forms.question.correctOption);
    const correctOption = currentCorrect === '' || currentCorrect === index ? '' : currentCorrect > index ? String(currentCorrect - 1) : String(currentCorrect);
    setForms({ ...forms, question: { ...forms.question, options, correctOption } });
  }
}

function LearningForm({ title, children, onSubmit, submitLabel, submitting, editing, onCancel }) {
  return (
    <form onSubmit={onSubmit} noValidate className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h3 className="text-lg font-bold text-ink">{title}</h3>
        {editing && <button type="button" onClick={onCancel} className="rounded-md bg-slate-100 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-200">Cancel</button>}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">{children}</div>
      <button type="submit" disabled={submitting} className="mt-4 rounded-md bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60">
        {submitting ? 'Saving...' : submitLabel}
      </button>
    </form>
  );
}

function Field({ label, required = false, className = '', children }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1 block text-sm font-semibold text-slate-700">{label}{required ? <span className="ml-1 text-red-600">*</span> : <span className="ml-1 text-xs font-normal text-slate-400">(optional)</span>}</span>
      {children}
    </label>
  );
}

function CheckboxField({ label, checked, onChange }) {
  return (
    <label className="flex items-center gap-2 rounded-md border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700">
      <input className="w-auto" type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}

function ReadOnlyField({ label, value }) {
  return (
    <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
      <span className="block text-xs font-bold uppercase tracking-wide text-slate-500">{label}</span>
      <span className="font-semibold text-ink">{value || '-'}</span>
    </div>
  );
}

function EmptyState({ text }) {
  return <div className="rounded-lg border border-slate-200 bg-white p-5 text-center text-sm text-slate-500 shadow-sm">{text}</div>;
}

function LoadingState() {
  return <div className="rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-500 shadow-sm">Loading records...</div>;
}

function normalizeRows(rows = []) {
  return rows.map(normalizeRow);
}

function normalizeRow(row) {
  return { ...row, _id: row.id || row._id };
}

function getRefId(value) {
  return value?.id || value?._id || value || '';
}

function preview(value, limit = 120) {
  const text = String(value || '').trim();
  return text.length > limit ? `${text.slice(0, limit)}...` : text || '-';
}

function PreviewText({ text }) {
  return <span className="block max-w-md whitespace-pre-line break-words">{preview(text)}</span>;
}

function labelFor(type) {
  return { module: 'Module', chapter: 'Chapter', note: 'Note', question: 'Question' }[type] || 'Record';
}

function chapterColumns() {
  return [
    { key: 'title', label: 'Title' },
    { key: 'description', label: 'Description', render: (row) => <PreviewText text={row.description} /> },
    { key: 'order', label: 'Order' },
    { key: 'active', label: 'Status', render: (row) => <StatusBadge>{row.active ? 'Active' : 'Inactive'}</StatusBadge> }
  ];
}

function pickModule(row) {
  return { title: row.title || '', description: row.description || '', order: row.order || 0, active: row.active !== false };
}

function pickChapter(row) {
  return { title: row.title || '', description: row.description || '', order: row.order || 0, active: row.active !== false };
}

function pickNote(row) {
  return { title: row.title || '', content: row.content || '', order: row.order || 0, published: Boolean(row.published) };
}

function pickQuestion(row) {
  return {
    questionText: row.questionText || '',
    options: Array.isArray(row.options) && row.options.length >= 2 ? row.options : ['', ''],
    correctOption: row.correctOption === undefined || row.correctOption === null ? '' : String(row.correctOption),
    explanation: row.explanation || '',
    marks: row.marks || 1,
    active: row.active !== false
  };
}

function validateQuestionForm(form) {
  const questionText = form.questionText.trim();
  const options = form.options.map((option) => option.trim());
  if (!questionText) return 'Question text is required.';
  if (options.length < 2 || options.length > 6) return 'Questions must have 2 to 6 options.';
  if (options.some((option) => !option)) return 'Options cannot be blank.';
  if (new Set(options.map((option) => option.toLowerCase())).size !== options.length) return 'Options must be distinct.';
  if (form.correctOption === '') return 'Select the correct option.';
  const correctIndex = Number(form.correctOption);
  if (!Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex >= options.length) return 'Correct option must match one current option.';
  if (!Number.isFinite(Number(form.marks)) || Number(form.marks) <= 0) return 'Marks must be a positive number.';
  return '';
}

function optionLabel(row) {
  const index = Number(row.correctOption);
  if (!Array.isArray(row.options) || !Number.isInteger(index) || index < 0 || index >= row.options.length) return '-';
  return row.options[index];
}
