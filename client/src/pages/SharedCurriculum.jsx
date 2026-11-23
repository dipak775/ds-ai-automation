import React, { useEffect, useMemo, useState } from 'react';
import { api } from '../api/client.js';
import {
  archiveCourseCurriculum,
  archiveLearningChapter,
  archiveLearningSubject,
  archiveSharedNote,
  archiveSharedQuestion,
  createCourseCurriculum,
  createLearningChapter,
  createLearningSubject,
  createSharedNote,
  createSharedQuestion,
  createCentralNote,
  createCentralQuestion,
  getCentralNote,
  getCentralQuestion,
  listCourseCurriculum,
  listLearningChapters,
  listLearningSubjects,
  listSharedNotes,
  listSharedQuestions,
  listCentralNotes,
  listCentralQuestions,
  updateCourseCurriculum,
  updateLearningChapter,
  updateLearningSubject,
  updateCentralNote,
  updateCentralQuestion
} from '../api/sharedCurriculum.js';
import CrudTable from '../components/CrudTable.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import AssignmentManagerDrawer from '../components/AssignmentManagerDrawer.jsx';
import ExamMappings from '../components/ExamMappings.jsx';
import PortalAccess from './PortalAccess.jsx';

const tabs = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'subjects', label: 'Subjects' },
  { id: 'chapters', label: 'Chapters' },
  { id: 'notes', label: 'Notes' },
  { id: 'questions', label: 'Question Bank' },
  { id: 'assignments', label: 'Course Assignments' },
  { id: 'exam-mappings', label: 'Exam Mappings' },
  { id: 'student-access', label: 'Student Course Access' }
];
const questionTypes = ['MCQ', 'ShortAnswer', 'LongAnswer', 'Coding'];
const difficulties = ['Easy', 'Medium', 'Hard'];
const blankSubject = { title: '', slug: '', description: '', category: '', order: 0, active: true };
const blankChapter = { title: '', slug: '', description: '', order: 0, active: true };
const blankNote = { title: '', summary: '', content: '', codeExamples: '', order: 0, active: true, published: false };
const blankQuestion = {
  questionType: 'MCQ',
  questionText: '',
  difficulty: 'Medium',
  marks: 1,
  studentVisible: true,
  examEligible: false,
  active: true,
  order: 0,
  tagsText: '',
  options: ['', ''],
  correctOption: '',
  explanation: '',
  modelAnswer: '',
  detailedAnswer: '',
  keyPointsText: '',
  programmingLanguage: '',
  title: '',
  problemStatement: '',
  inputDescription: '',
  outputDescription: '',
  examples: '',
  constraints: '',
  starterCode: '',
  solutionCode: '',
  codingExplanation: '',
  sampleInput: '',
  sampleOutput: ''
};
const blankAssignment = { chapterId: '', subjectOrder: 0, chapterOrder: 0, active: true };
const initialPagination = { page: 1, limit: 20, totalPages: 1, hasPreviousPage: false, hasNextPage: false };

export default function SharedCurriculum() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [courses, setCourses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [chapters, setChapters] = useState([]);
  const [notes, setNotes] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [contentLocations, setContentLocations] = useState([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState('');
  const [selectedChapterId, setSelectedChapterId] = useState('');
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [subjectFilters, setSubjectFilters] = useState({ page: 1, limit: 20, search: '', active: '', sortBy: 'order', sortOrder: 'asc' });
  const [chapterFilters, setChapterFilters] = useState({ page: 1, limit: 20, search: '', active: '', sortBy: 'order', sortOrder: 'asc' });
  const [noteFilters, setNoteFilters] = useState({ page: 1, limit: 20, search: '', active: '', published: '', sortBy: 'order', sortOrder: 'asc' });
  const [questionFilters, setQuestionFilters] = useState({ page: 1, limit: 20, search: '', questionType: '', difficulty: '', active: '', studentVisible: '', examEligible: '', sortBy: 'order', sortOrder: 'asc' });
  const [assignmentFilters, setAssignmentFilters] = useState({ page: 1, limit: 20, search: '', active: '', subjectId: '', chapterId: '', includeInactiveParents: 'true', sortBy: 'subjectOrder', sortOrder: 'asc' });
  const [pagination, setPagination] = useState({ subjects: initialPagination, chapters: initialPagination, notes: initialPagination, questions: initialPagination, assignments: initialPagination });
  const [forms, setForms] = useState({ subject: blankSubject, chapter: blankChapter, note: blankNote, question: blankQuestion, assignment: blankAssignment });
  const [editing, setEditing] = useState({ type: '', id: '' });
  const [confirmArchive, setConfirmArchive] = useState({ type: '', id: '' });
  const [loading, setLoading] = useState({ courses: true, subjects: false, chapters: false, notes: false, questions: false, assignments: false, detail: false });
  const [submitting, setSubmitting] = useState('');
  const [message, setMessage] = useState({ type: '', text: '' });
  const [assignmentManager, setAssignmentManager] = useState(null);

  useEffect(() => {
    api('/courses')
      .then((rows) => setCourses(Array.isArray(rows) ? rows.filter((course) => course.active !== false && course.status !== 'Inactive') : []))
      .catch((err) => showError(err.message))
      .finally(() => setLoading((current) => ({ ...current, courses: false })));
  }, []);

  useEffect(() => {
    loadSubjects();
  }, [subjectFilters]);

  useEffect(() => {
    if (!selectedSubjectId) {
      setChapters([]);
      setSelectedChapterId('');
      return;
    }
    loadChapters();
  }, [selectedSubjectId, chapterFilters]);

  useEffect(() => {
    loadNotes();
  }, [noteFilters]);

  useEffect(() => {
    loadQuestions();
  }, [questionFilters]);

  useEffect(() => {
    if (!selectedCourseId) {
      setAssignments([]);
      return;
    }
    loadAssignments();
  }, [selectedCourseId, assignmentFilters]);

  const selectedSubject = subjects.find((subject) => subject.id === selectedSubjectId);
  const selectedChapter = chapters.find((chapter) => chapter.id === selectedChapterId);
  const selectedCourse = courses.find((course) => course._id === selectedCourseId || course.id === selectedCourseId);
  const eligibleChapters = chapters.filter((chapter) => chapter.active !== false);
  const dashboardStats = useMemo(() => ({
    subjects: subjects.length,
    chapters: chapters.length,
    notes: notes.length,
    questions: questions.length,
    assignments: assignments.length
  }), [subjects, chapters, notes, questions, assignments]);

  async function loadSubjects() {
    setLoading((current) => ({ ...current, subjects: true }));
    try {
      const data = await listLearningSubjects(subjectFilters);
      const rows = normalizeRows(data.subjects);
      setSubjects(rows);
      setPagination((current) => ({ ...current, subjects: pageFrom(data) }));
      if (selectedSubjectId && !rows.some((subject) => subject.id === selectedSubjectId)) {
        setSelectedSubjectId('');
      }
    } catch (err) {
      showError(err.message);
    } finally {
      setLoading((current) => ({ ...current, subjects: false }));
    }
  }

  async function loadChapters() {
    setLoading((current) => ({ ...current, chapters: true }));
    try {
      const data = await listLearningChapters(selectedSubjectId, chapterFilters);
      const rows = normalizeRows(data.chapters);
      setChapters(rows);
      setPagination((current) => ({ ...current, chapters: pageFrom(data) }));
      if (selectedChapterId && !rows.some((chapter) => chapter.id === selectedChapterId)) {
        setSelectedChapterId('');
      }
    } catch (err) {
      showError(err.message);
    } finally {
      setLoading((current) => ({ ...current, chapters: false }));
    }
  }

  async function loadNotes() {
    setLoading((current) => ({ ...current, notes: true }));
    try {
      const data = await listCentralNotes(noteFilters);
      setNotes(normalizeRows(data.notes));
      setPagination((current) => ({ ...current, notes: pageFrom(data) }));
    } catch (err) {
      showError(err.message);
    } finally {
      setLoading((current) => ({ ...current, notes: false }));
    }
  }

  async function loadQuestions() {
    setLoading((current) => ({ ...current, questions: true }));
    try {
      const data = await listCentralQuestions(questionFilters);
      setQuestions(normalizeRows(data.questions));
      setPagination((current) => ({ ...current, questions: pageFrom(data) }));
    } catch (err) {
      showError(err.message);
    } finally {
      setLoading((current) => ({ ...current, questions: false }));
    }
  }

  async function loadAssignments() {
    setLoading((current) => ({ ...current, assignments: true }));
    try {
      const data = await listCourseCurriculum(selectedCourseId, assignmentFilters);
      setAssignments(normalizeRows(data.curricula));
      setPagination((current) => ({ ...current, assignments: pageFrom(data) }));
    } catch (err) {
      showError(err.message);
    } finally {
      setLoading((current) => ({ ...current, assignments: false }));
    }
  }

  function resetEditing(type = '') {
    setEditing({ type: '', id: '' });
    setConfirmArchive({ type: '', id: '' });
    if (!type || type === 'subject') setForms((current) => ({ ...current, subject: blankSubject }));
    if (!type || type === 'chapter') setForms((current) => ({ ...current, chapter: blankChapter }));
    if (!type || type === 'note') setForms((current) => ({ ...current, note: blankNote }));
    if (!type || type === 'question') setForms((current) => ({ ...current, question: blankQuestion }));
    if (!type || type === 'note' || type === 'question') setContentLocations([]);
    if (!type || type === 'assignment') setForms((current) => ({ ...current, assignment: blankAssignment }));
  }

  function showError(text) {
    setMessage({ type: 'error', text });
  }

  function showSuccess(text) {
    setMessage({ type: 'success', text });
  }

  async function submitSubject(event) {
    event.preventDefault();
    const payload = {
      title: forms.subject.title.trim(),
      slug: forms.subject.slug.trim(),
      description: forms.subject.description.trim(),
      category: forms.subject.category.trim(),
      order: Number(forms.subject.order || 0),
      active: Boolean(forms.subject.active)
    };
    if (!payload.title || !payload.slug) return showError('Subject title and slug are required.');
    if (!isSafeSlug(payload.slug)) return showError('Slug must use lowercase letters, numbers, and single hyphen separators only.');
    setSubmitting('subject');
    try {
      if (editing.type === 'subject') await updateLearningSubject(editing.id, payload);
      else await createLearningSubject(payload);
      showSuccess(editing.type === 'subject' ? 'Subject updated.' : 'Subject created.');
      resetEditing('subject');
      await loadSubjects();
    } catch (err) {
      showError(err.message);
    } finally {
      setSubmitting('');
    }
  }

  async function submitChapter(event) {
    event.preventDefault();
    if (!selectedSubjectId) return showError('Select a subject before saving a chapter.');
    const payload = {
      title: forms.chapter.title.trim(),
      slug: forms.chapter.slug.trim(),
      description: forms.chapter.description.trim(),
      order: Number(forms.chapter.order || 0),
      active: Boolean(forms.chapter.active)
    };
    if (!payload.title || !payload.slug) return showError('Chapter title and slug are required.');
    if (!isSafeSlug(payload.slug)) return showError('Slug must use lowercase letters, numbers, and single hyphen separators only.');
    setSubmitting('chapter');
    try {
      if (editing.type === 'chapter') await updateLearningChapter(editing.id, payload);
      else await createLearningChapter(selectedSubjectId, payload);
      showSuccess(editing.type === 'chapter' ? 'Chapter updated.' : 'Chapter created.');
      resetEditing('chapter');
      await loadChapters();
    } catch (err) {
      showError(err.message);
    } finally {
      setSubmitting('');
    }
  }

  async function submitNote(event) {
    event.preventDefault();
    if (editing.type !== 'note' && !selectedChapterId) return showError('Select a chapter before saving a note.');
    const payload = {
      title: forms.note.title.trim(),
      summary: forms.note.summary.trim(),
      content: forms.note.content.trim(),
      codeExamples: forms.note.codeExamples.trim(),
      order: Number(forms.note.order || 0),
      published: Boolean(forms.note.published),
      active: Boolean(forms.note.active)
    };
    if (!payload.title || !payload.content) return showError('Note title and content are required.');
    setSubmitting('note');
    try {
      if (editing.type === 'note') await updateCentralNote(editing.id, payload);
      else {
        if (!contentLocations.length) throw new Error('Add at least one Course–Subject–Chapter location.');
        await createCentralNote({ ...payload, assignments: contentLocations });
      }
      showSuccess(editing.type === 'note' ? 'Note updated.' : 'Note created.');
      resetEditing('note');
      await loadNotes();
    } catch (err) {
      showError(err.message);
    } finally {
      setSubmitting('');
    }
  }

  async function submitQuestion(event) {
    event.preventDefault();
    if (editing.type !== 'question' && !selectedChapterId) return showError('Select a chapter before saving a question.');
    const validation = validateQuestion(forms.question);
    if (validation) return showError(validation);
    const payload = questionPayload(forms.question);
    setSubmitting('question');
    try {
      if (editing.type === 'question') await updateCentralQuestion(editing.id, payload);
      else {
        if (!contentLocations.length) throw new Error('Add at least one Course–Subject–Chapter location.');
        await createCentralQuestion({ ...payload, assignments: contentLocations });
      }
      showSuccess(editing.type === 'question' ? 'Question updated.' : 'Question created.');
      resetEditing('question');
      await loadQuestions();
    } catch (err) {
      showError(err.message);
    } finally {
      setSubmitting('');
    }
  }

  async function submitAssignment(event) {
    event.preventDefault();
    if (!selectedCourseId) return showError('Select a course before assigning curriculum.');
    if (!forms.assignment.chapterId) return showError('Select a chapter to assign.');
    const payload = {
      chapterId: forms.assignment.chapterId,
      subjectOrder: Number(forms.assignment.subjectOrder || 0),
      chapterOrder: Number(forms.assignment.chapterOrder || 0),
      active: Boolean(forms.assignment.active)
    };
    setSubmitting('assignment');
    try {
      if (editing.type === 'assignment') await updateCourseCurriculum(editing.id, {
        active: payload.active,
        subjectOrder: payload.subjectOrder,
        chapterOrder: payload.chapterOrder
      });
      else await createCourseCurriculum(selectedCourseId, payload);
      showSuccess(editing.type === 'assignment' ? 'Assignment updated.' : 'Curriculum assigned to course.');
      resetEditing('assignment');
      await loadAssignments();
    } catch (err) {
      showError(err.message);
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
      if (type === 'subject') await archiveLearningSubject(id);
      if (type === 'chapter') await archiveLearningChapter(id);
      if (type === 'note') await archiveSharedNote(id);
      if (type === 'question') await archiveSharedQuestion(id);
      if (type === 'assignment') await archiveCourseCurriculum(id);
      showSuccess(`${labelFor(type)} deactivated.`);
      setConfirmArchive({ type: '', id: '' });
      if (type === 'subject') await loadSubjects();
      if (type === 'chapter') await loadChapters();
      if (type === 'note') await loadNotes();
      if (type === 'question') await loadQuestions();
      if (type === 'assignment') await loadAssignments();
    } catch (err) {
      showError(err.message);
    } finally {
      setSubmitting('');
    }
  }

  async function editRecord(type, row) {
    setConfirmArchive({ type: '', id: '' });
    setEditing({ type, id: row.id });
    if (type === 'subject') setForms((current) => ({ ...current, subject: pickSubject(row) }));
    if (type === 'chapter') setForms((current) => ({ ...current, chapter: pickChapter(row) }));
    if (type === 'note') {
      setLoading((current) => ({ ...current, detail: true }));
      try {
        const data = await getCentralNote(row.id);
        setForms((current) => ({ ...current, note: pickNote(data.note) }));
      } catch (err) {
        showError(err.message);
      } finally {
        setLoading((current) => ({ ...current, detail: false }));
      }
    }
    if (type === 'question') {
      setLoading((current) => ({ ...current, detail: true }));
      try {
        const data = await getCentralQuestion(row.id);
        setForms((current) => ({ ...current, question: pickQuestion(data.question) }));
      } catch (err) {
        showError(err.message);
      } finally {
        setLoading((current) => ({ ...current, detail: false }));
      }
    }
    if (type === 'assignment') {
      setForms((current) => ({ ...current, assignment: pickAssignment(row) }));
      const subjectId = row.subject?.id || '';
      if (subjectId && subjectId !== selectedSubjectId) setSelectedSubjectId(subjectId);
    }
  }

  function changeTab(tab) {
    setActiveTab(tab);
    setMessage({ type: '', text: '' });
    setConfirmArchive({ type: '', id: '' });
  }

  return (
    <div className="space-y-5">
      <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-brand">Learning Content</p>
        <h2 className="mt-1 text-2xl font-bold text-ink">Course Learning Management</h2>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
          Manage shared subjects, chapters, notes, practice questions, and course assignments. Assignments grant course-level access; they do not duplicate shared content or create student enrollments.
        </p>
      </section>

      {message.text ? <div className={`rounded-md px-3 py-2 text-sm ${message.type === 'success' ? 'bg-teal-50 text-teal-800' : 'bg-red-50 text-red-700'}`}>{message.text}</div> : null}

      <div className="flex gap-2 overflow-x-auto rounded-lg border border-slate-200 bg-white p-2 shadow-sm" role="tablist" aria-label="Shared curriculum sections">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => changeTab(tab.id)}
            className={`whitespace-nowrap rounded-md px-4 py-2 text-sm font-semibold ${activeTab === tab.id ? 'bg-brand text-white' : 'bg-slate-50 text-slate-700 hover:bg-slate-100'}`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'dashboard' && renderDashboard()}
      {activeTab === 'subjects' && renderSubjects()}
      {activeTab === 'chapters' && renderChapters()}
      {activeTab === 'notes' && renderNotes()}
      {activeTab === 'questions' && renderQuestions()}
      {activeTab === 'assignments' && renderAssignments()}
      {activeTab === 'exam-mappings' && <ExamMappings courses={courses} />}
      {activeTab === 'student-access' && <PortalAccess />}
      {assignmentManager ? <AssignmentManagerDrawer content={assignmentManager.content} kind={assignmentManager.kind} courses={courses} onClose={() => setAssignmentManager(null)} onChanged={() => assignmentManager.kind === 'question' ? loadQuestions() : loadNotes()} /> : null}
    </div>
  );

  function renderDashboard() {
    return (
      <div className="grid gap-4 lg:grid-cols-3">
        <MetricCard label="Subjects loaded" value={dashboardStats.subjects} />
        <MetricCard label="Chapters in selected subject" value={dashboardStats.chapters} />
        <MetricCard label="Assignments in selected course" value={dashboardStats.assignments} />
        <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm lg:col-span-3">
          <h3 className="text-lg font-bold text-ink">Reuse boundary</h3>
          <div className="mt-3 grid gap-3 text-sm text-slate-600 md:grid-cols-3">
            <p>One shared chapter can be assigned to multiple courses.</p>
            <p>Editing shared notes or questions updates the shared source for every assigned course.</p>
            <p>Student access still requires an active enrollment; this page does not grant enrollments.</p>
          </div>
        </section>
      </div>
    );
  }

  function renderSubjects() {
    return (
      <section className="space-y-4">
        <FilterBar filters={subjectFilters} setFilters={setSubjectFilters} fields={['search', 'active']} onClear={() => setSubjectFilters({ page: 1, limit: 20, search: '', active: '', sortBy: 'order', sortOrder: 'asc' })} />
        <AdminForm title={editing.type === 'subject' ? 'Edit Subject' : 'Create Subject'} submitting={submitting === 'subject'} submitLabel={editing.type === 'subject' ? 'Update Subject' : 'Create Subject'} onSubmit={submitSubject} onCancel={() => resetEditing('subject')} editing={editing.type === 'subject'}>
          <Field label="Title" required><input maxLength={180} value={forms.subject.title} onChange={(e) => setForm('subject', 'title', e.target.value)} /></Field>
          <Field label="Slug" required><input maxLength={180} value={forms.subject.slug} onChange={(e) => setForm('subject', 'slug', slugifyInput(e.target.value))} placeholder="computer-basics" /></Field>
          <Field label="Category"><input maxLength={120} value={forms.subject.category} onChange={(e) => setForm('subject', 'category', e.target.value)} /></Field>
          <Field label="Display order"><input type="number" min="0" value={forms.subject.order} onChange={(e) => setForm('subject', 'order', e.target.value)} /></Field>
          <Field label="Description" className="sm:col-span-2"><textarea maxLength={2000} value={forms.subject.description} onChange={(e) => setForm('subject', 'description', e.target.value)} /></Field>
          <CheckboxField label="Active" checked={forms.subject.active} onChange={(checked) => setForm('subject', 'active', checked)} />
        </AdminForm>
        {loading.subjects ? <LoadingState /> : (
          <>
            <CrudTable columns={subjectColumns()} rows={subjects} onEdit={(row) => editRecord('subject', row)} renderActions={(row) => archiveButton('subject', row)} />
            <PaginationControls page={pagination.subjects} onPage={(page) => setSubjectFilters((current) => ({ ...current, page }))} />
          </>
        )}
      </section>
    );
  }

  function renderChapters() {
    return (
      <section className="space-y-4">
        <SelectionPanel showSubject />
        {!selectedSubjectId ? <EmptyState text="Select a subject before managing chapters." /> : (
          <>
            <FilterBar filters={chapterFilters} setFilters={setChapterFilters} fields={['search', 'active']} onClear={() => setChapterFilters({ page: 1, limit: 20, search: '', active: '', sortBy: 'order', sortOrder: 'asc' })} />
            <AdminForm title={editing.type === 'chapter' ? 'Edit Chapter' : 'Create Chapter'} submitting={submitting === 'chapter'} submitLabel={editing.type === 'chapter' ? 'Update Chapter' : 'Create Chapter'} onSubmit={submitChapter} onCancel={() => resetEditing('chapter')} editing={editing.type === 'chapter'}>
              <ReadOnly label="Subject" value={selectedSubject?.title} />
              <Field label="Title" required><input maxLength={180} value={forms.chapter.title} onChange={(e) => setForm('chapter', 'title', e.target.value)} /></Field>
              <Field label="Slug" required><input maxLength={180} value={forms.chapter.slug} onChange={(e) => setForm('chapter', 'slug', slugifyInput(e.target.value))} /></Field>
              <Field label="Display order"><input type="number" min="0" value={forms.chapter.order} onChange={(e) => setForm('chapter', 'order', e.target.value)} /></Field>
              <Field label="Description" className="sm:col-span-2"><textarea maxLength={2000} value={forms.chapter.description} onChange={(e) => setForm('chapter', 'description', e.target.value)} /></Field>
              <CheckboxField label="Active" checked={forms.chapter.active} onChange={(checked) => setForm('chapter', 'active', checked)} />
            </AdminForm>
            {loading.chapters ? <LoadingState /> : (
              <>
                <CrudTable columns={chapterColumns()} rows={chapters} onEdit={(row) => editRecord('chapter', row)} renderActions={(row) => chapterActions(row)} />
                <PaginationControls page={pagination.chapters} onPage={(page) => setChapterFilters((current) => ({ ...current, page }))} />
              </>
            )}
          </>
        )}
      </section>
    );
  }

  function renderNotes() {
    return (
      <section className="space-y-4">
        <SelectionPanel showCourse showSubject showChapter />
        <>
            <FilterBar filters={noteFilters} setFilters={setNoteFilters} fields={['search', 'active', 'published']} onClear={() => setNoteFilters({ page: 1, limit: 20, search: '', active: '', published: '', sortBy: 'order', sortOrder: 'asc' })} />
            <AdminForm title={editing.type === 'note' ? 'Edit Note' : 'Create Note'} submitting={submitting === 'note' || loading.detail} submitLabel={editing.type === 'note' ? 'Update Note' : 'Create Note'} onSubmit={submitNote} onCancel={() => resetEditing('note')} editing={editing.type === 'note'}>
              <ReadOnly label="Chapter" value={selectedChapter?.title} />
              <Field label="Title" required><input maxLength={180} value={forms.note.title} onChange={(e) => setForm('note', 'title', e.target.value)} /></Field>
              <Field label="Summary" className="sm:col-span-2"><textarea rows={3} maxLength={2000} value={forms.note.summary} onChange={(e) => setForm('note', 'summary', e.target.value)} /></Field>
              <Field label="Content" required className="sm:col-span-2"><textarea rows={8} maxLength={100000} value={forms.note.content} onChange={(e) => setForm('note', 'content', e.target.value)} /></Field>
              <Field label="Code examples" className="sm:col-span-2"><textarea rows={5} maxLength={50000} value={forms.note.codeExamples} onChange={(e) => setForm('note', 'codeExamples', e.target.value)} /></Field>
              <Field label="Display order"><input type="number" min="0" value={forms.note.order} onChange={(e) => setForm('note', 'order', e.target.value)} /></Field>
              <CheckboxField label="Active" checked={forms.note.active} onChange={(checked) => setForm('note', 'active', checked)} />
              <CheckboxField label="Published" checked={forms.note.published} onChange={(checked) => setForm('note', 'published', checked)} />
              {editing.type !== 'note' ? <AssignmentPicker /> : null}
              <p className="text-xs text-slate-500 sm:col-span-2">{forms.note.content.length}/100000 characters. Preview is rendered as plain text.</p>
            </AdminForm>
            {forms.note.content ? <PlainPreview title="Note Preview" text={forms.note.content} /> : null}
            {loading.notes ? <LoadingState /> : (
              <>
                <CrudTable columns={noteColumns((row) => setAssignmentManager({ kind: 'note', content: row }))} rows={notes} onEdit={(row) => editRecord('note', row)} renderActions={(row) => contentActions('note', row)} />
                <PaginationControls page={pagination.notes} onPage={(page) => setNoteFilters((current) => ({ ...current, page }))} />
              </>
            )}
          </>
      </section>
    );
  }

  function renderQuestions() {
    return (
      <section className="space-y-4">
        <SelectionPanel showCourse showSubject showChapter />
        <>
            <FilterBar filters={questionFilters} setFilters={setQuestionFilters} fields={['search', 'questionType', 'difficulty', 'active', 'studentVisible', 'examEligible']} onClear={() => setQuestionFilters({ page: 1, limit: 20, search: '', questionType: '', difficulty: '', active: '', studentVisible: '', examEligible: '', sortBy: 'order', sortOrder: 'asc' })} />
            <AdminForm title={editing.type === 'question' ? 'Edit Question' : 'Create Question'} submitting={submitting === 'question' || loading.detail} submitLabel={editing.type === 'question' ? 'Update Question' : 'Create Question'} onSubmit={submitQuestion} onCancel={() => resetEditing('question')} editing={editing.type === 'question'}>
              <ReadOnly label="Chapter" value={selectedChapter?.title} />
              <div className="sm:col-span-2" role="tablist" aria-label="Question type">
                <p className="mb-2 text-sm font-semibold text-slate-700">Select question type <span className="text-red-600">*</span></p>
                <div className="flex flex-wrap gap-2">{questionTypes.map((type) => (
                  <button key={type} type="button" role="tab" aria-selected={forms.question.questionType === type} disabled={editing.type === 'question'} onClick={() => changeQuestionType(type)} className={`rounded-md px-4 py-2 text-sm font-semibold ${forms.question.questionType === type ? 'bg-brand text-white' : 'bg-slate-100 text-slate-700'}`}>
                    {type === 'ShortAnswer' ? 'Short Answer' : type === 'LongAnswer' ? 'Long Answer' : type}
                  </button>
                ))}</div>
              </div>
              <Field label="Question / prompt" required className="sm:col-span-2"><textarea rows={4} maxLength={10000} value={forms.question.questionText} onChange={(e) => setForm('question', 'questionText', e.target.value)} /></Field>
              <Field label="Difficulty" required><select value={forms.question.difficulty} onChange={(e) => setForm('question', 'difficulty', e.target.value)}>{difficulties.map((item) => <option key={item} value={item}>{item}</option>)}</select></Field>
              <Field label="Marks"><input type="number" min="0" max="100" value={forms.question.marks} onChange={(e) => setForm('question', 'marks', e.target.value)} /></Field>
              <Field label="Display order"><input type="number" min="0" value={forms.question.order} onChange={(e) => setForm('question', 'order', e.target.value)} /></Field>
              <Field label="Tags"><input maxLength={2000} value={forms.question.tagsText} onChange={(e) => setForm('question', 'tagsText', e.target.value)} placeholder="comma, separated" /></Field>
              {questionTypeFields()}
              <CheckboxField label="Active" checked={forms.question.active} onChange={(checked) => setForm('question', 'active', checked)} />
              <CheckboxField label="Student visible" checked={forms.question.studentVisible} onChange={(checked) => setForm('question', 'studentVisible', checked)} />
              <CheckboxField label="Exam eligible" checked={forms.question.examEligible} disabled={forms.question.questionType !== 'MCQ' || !forms.question.active} onChange={(checked) => setForm('question', 'examEligible', checked)} />
              {editing.type !== 'question' ? <AssignmentPicker /> : null}
            </AdminForm>
            {loading.questions ? <LoadingState /> : (
              <>
                <CrudTable columns={questionColumns((row) => setAssignmentManager({ kind: 'question', content: row }))} rows={questions} onEdit={(row) => editRecord('question', row)} renderActions={(row) => contentActions('question', row)} />
                <PaginationControls page={pagination.questions} onPage={(page) => setQuestionFilters((current) => ({ ...current, page }))} />
              </>
            )}
          </>
      </section>
    );
  }

  function renderAssignments() {
    return (
      <section className="space-y-4">
        <SelectionPanel showCourse showSubject showChapter />
        {!selectedCourseId ? <EmptyState text="Select a course before assigning shared curriculum." /> : (
          <>
            <div className="rounded-lg border border-teal-100 bg-teal-50 p-4 text-sm leading-6 text-teal-900">
              Assignments reuse shared chapters. They do not duplicate notes/questions and do not grant student enrollment.
            </div>
            <FilterBar filters={assignmentFilters} setFilters={setAssignmentFilters} fields={['search', 'active', 'includeInactiveParents']} onClear={() => setAssignmentFilters({ page: 1, limit: 20, search: '', active: '', subjectId: '', chapterId: '', includeInactiveParents: 'true', sortBy: 'subjectOrder', sortOrder: 'asc' })} />
            <AdminForm title={editing.type === 'assignment' ? 'Edit Assignment' : 'Assign Chapter to Course'} submitting={submitting === 'assignment'} submitLabel={editing.type === 'assignment' ? 'Update Assignment' : 'Create Assignment'} onSubmit={submitAssignment} onCancel={() => resetEditing('assignment')} editing={editing.type === 'assignment'}>
              <ReadOnly label="Course" value={selectedCourse?.title || selectedCourse?.name} />
              <Field label="Chapter" required>
                <select value={forms.assignment.chapterId} disabled={!selectedSubjectId || editing.type === 'assignment'} onChange={(e) => setForm('assignment', 'chapterId', e.target.value)}>
                  <option value="">{selectedSubjectId ? 'Select chapter' : 'Select subject first'}</option>
                  {eligibleChapters.map((chapter) => <option key={chapter.id} value={chapter.id}>{chapter.title}</option>)}
                </select>
              </Field>
              <Field label="Subject order"><input type="number" min="0" value={forms.assignment.subjectOrder} onChange={(e) => setForm('assignment', 'subjectOrder', e.target.value)} /></Field>
              <Field label="Chapter order"><input type="number" min="0" value={forms.assignment.chapterOrder} onChange={(e) => setForm('assignment', 'chapterOrder', e.target.value)} /></Field>
              <CheckboxField label="Active assignment" checked={forms.assignment.active} onChange={(checked) => setForm('assignment', 'active', checked)} />
            </AdminForm>
            {loading.assignments ? <LoadingState /> : (
              <>
                <CrudTable columns={assignmentColumns()} rows={assignments} onEdit={(row) => editRecord('assignment', row)} renderActions={(row) => archiveButton('assignment', row, 'Deactivate')} />
                <PaginationControls page={pagination.assignments} onPage={(page) => setAssignmentFilters((current) => ({ ...current, page }))} />
              </>
            )}
          </>
        )}
      </section>
    );
  }

  function SelectionPanel({ showCourse = false, showSubject = false, showChapter = false }) {
    const contentMode = showCourse && (activeTab === 'notes' || activeTab === 'questions');
    const assignedSubjectIds = new Set(assignments.filter((item) => item.active !== false).map((item) => item.subject?.id || item.subject?._id || item.subject));
    const assignedChapterIds = new Set(assignments.filter((item) => item.active !== false).map((item) => item.chapter?.id || item.chapter?._id || item.chapter));
    const selectableSubjects = contentMode && selectedCourseId ? subjects.filter((item) => assignedSubjectIds.has(item.id)) : subjects;
    const selectableChapters = contentMode && selectedCourseId ? chapters.filter((item) => assignedChapterIds.has(item.id)) : chapters;
    return (
      <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid gap-3 md:grid-cols-3">
          {showCourse ? (
            <Field label="Course" required>
              <select value={selectedCourseId} disabled={loading.courses} onChange={(e) => { setSelectedCourseId(e.target.value); setSelectedSubjectId(''); setSelectedChapterId(''); setAssignmentFilters((current) => ({ ...current, page: 1, subjectId: '', chapterId: '' })); resetEditing('assignment'); }}>
                <option value="">{loading.courses ? 'Loading courses...' : 'Select course'}</option>
                {courses.map((course) => <option key={course._id || course.id} value={course._id || course.id}>{course.title || course.name}</option>)}
              </select>
            </Field>
          ) : null}
          {showSubject ? (
            <Field label="Subject" required>
              <select value={selectedSubjectId} onChange={(e) => {
                setSelectedSubjectId(e.target.value);
                setSelectedChapterId('');
                setChapterFilters((current) => ({ ...current, page: 1 }));
                if (showCourse) setAssignmentFilters((current) => ({ ...current, page: 1, subjectId: e.target.value, chapterId: '' }));
                resetEditing();
              }}>
                <option value="">Select subject</option>
                {selectableSubjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.title}{subject.active ? '' : ' (Inactive)'}</option>)}
              </select>
            </Field>
          ) : null}
          {showChapter ? (
            <Field label="Chapter" required>
              <select value={selectedChapterId} disabled={!selectedSubjectId} onChange={(e) => {
                setSelectedChapterId(e.target.value);
                if (showCourse) setAssignmentFilters((current) => ({ ...current, page: 1, chapterId: e.target.value }));
                resetEditing();
              }}>
                <option value="">{selectedSubjectId ? 'Select chapter' : 'Select subject first'}</option>
                {selectableChapters.map((chapter) => <option key={chapter.id} value={chapter.id}>{chapter.title}{chapter.active ? '' : ' (Inactive)'}</option>)}
              </select>
            </Field>
          ) : null}
        </div>
      </section>
    );
  }

  function AssignmentPicker() {
    const addLocation = () => {
      if (!selectedCourseId || !selectedSubjectId || !selectedChapterId) return showError('Select a course, subject, and chapter before adding a location.');
      const row = { course: selectedCourseId, subject: selectedSubjectId, chapter: selectedChapterId };
      if (contentLocations.some((item) => item.course === row.course && item.subject === row.subject && item.chapter === row.chapter)) return showError('That location is already selected.');
      setContentLocations((current) => [...current, row]);
    };
    return (
      <div className="rounded-lg border border-teal-200 bg-teal-50 p-4 sm:col-span-2">
        <h4 className="font-semibold text-teal-950">Assign content</h4>
        <p className="mb-3 text-sm text-teal-800">Use the selectors above to choose an exact Course → Subject → Chapter location, add it, then choose another location.</p>
        <button type="button" className="rounded-md bg-teal-700 px-3 py-2 text-sm font-semibold text-white" onClick={addLocation}>Add selected location</button>
        <div className="mt-3 space-y-2">
          {contentLocations.map((row, index) => (
            <div key={`${row.course}-${row.subject}-${row.chapter}`} className="flex items-center justify-between rounded bg-white p-2 text-sm">
              <span>{courses.find((item) => (item._id || item.id) === row.course)?.title || row.course} → {subjects.find((item) => item.id === row.subject)?.title || row.subject} → {chapters.find((item) => item.id === row.chapter)?.title || row.chapter}</span>
              <button type="button" className="font-semibold text-red-700" onClick={() => setContentLocations((current) => current.filter((_, itemIndex) => itemIndex !== index))}>Remove</button>
            </div>
          ))}
          {!contentLocations.length ? <p className="text-sm text-teal-800">No locations added yet.</p> : null}
        </div>
      </div>
    );
  }

  function questionTypeFields() {
    if (forms.question.questionType === 'MCQ') {
      return (
        <div className="space-y-3 sm:col-span-2">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-semibold text-slate-700">Options <span className="text-red-600">*</span></p>
            <button type="button" disabled={forms.question.options.length >= 6} onClick={addOption} className="rounded-md bg-slate-100 px-3 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-200 disabled:opacity-50">Add Option</button>
          </div>
          {forms.question.options.map((option, index) => (
            <div key={`option-${index}`} className="grid gap-2 sm:grid-cols-[1fr_auto]">
              <input value={option} maxLength={1000} placeholder={`Option ${index + 1}`} onChange={(e) => updateOption(index, e.target.value)} />
              <button type="button" disabled={forms.question.options.length <= 2} onClick={() => removeOption(index)} className="rounded-md bg-red-50 px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50">Remove</button>
            </div>
          ))}
          <Field label="Correct option" required>
            <select value={forms.question.correctOption} onChange={(e) => setForm('question', 'correctOption', e.target.value)}>
              <option value="">Select correct option</option>
              {forms.question.options.map((option, index) => <option key={`correct-${index}`} value={index}>{option.trim() || `Option ${index + 1}`}</option>)}
            </select>
          </Field>
          <Field label="Explanation"><textarea rows={3} maxLength={5000} value={forms.question.explanation} onChange={(e) => setForm('question', 'explanation', e.target.value)} /></Field>
        </div>
      );
    }
    if (forms.question.questionType === 'ShortAnswer') {
      return <Field label="Model answer" required className="sm:col-span-2"><textarea rows={5} maxLength={20000} value={forms.question.modelAnswer} onChange={(e) => setForm('question', 'modelAnswer', e.target.value)} /></Field>;
    }
    if (forms.question.questionType === 'LongAnswer') {
      return (
        <>
          <Field label="Detailed answer" required className="sm:col-span-2"><textarea rows={6} maxLength={50000} value={forms.question.detailedAnswer} onChange={(e) => setForm('question', 'detailedAnswer', e.target.value)} /></Field>
          <Field label="Key points" className="sm:col-span-2"><textarea rows={3} value={forms.question.keyPointsText} onChange={(e) => setForm('question', 'keyPointsText', e.target.value)} placeholder="One key point per line" /></Field>
        </>
      );
    }
    return (
      <>
        <Field label="Coding title" required className="sm:col-span-2"><input maxLength={300} value={forms.question.title} onChange={(e) => setForm('question', 'title', e.target.value)} /></Field>
        <Field label="Language" required><input maxLength={80} value={forms.question.programmingLanguage} onChange={(e) => setForm('question', 'programmingLanguage', e.target.value)} /></Field>
        <Field label="Problem statement" required className="sm:col-span-2"><textarea rows={5} maxLength={30000} value={forms.question.problemStatement} onChange={(e) => setForm('question', 'problemStatement', e.target.value)} /></Field>
        <Field label="Input description" className="sm:col-span-2"><textarea rows={3} maxLength={10000} value={forms.question.inputDescription} onChange={(e) => setForm('question', 'inputDescription', e.target.value)} /></Field>
        <Field label="Output description" className="sm:col-span-2"><textarea rows={3} maxLength={10000} value={forms.question.outputDescription} onChange={(e) => setForm('question', 'outputDescription', e.target.value)} /></Field>
        <Field label="Examples" className="sm:col-span-2"><textarea rows={4} maxLength={20000} value={forms.question.examples} onChange={(e) => setForm('question', 'examples', e.target.value)} /></Field>
        <Field label="Constraints" className="sm:col-span-2"><textarea rows={3} maxLength={20000} value={forms.question.constraints} onChange={(e) => setForm('question', 'constraints', e.target.value)} /></Field>
        <Field label="Starter code" className="sm:col-span-2"><textarea rows={5} maxLength={50000} value={forms.question.starterCode} onChange={(e) => setForm('question', 'starterCode', e.target.value)} /></Field>
        <Field label="Solution code" required className="sm:col-span-2"><textarea rows={5} maxLength={50000} value={forms.question.solutionCode} onChange={(e) => setForm('question', 'solutionCode', e.target.value)} /></Field>
        <Field label="Coding explanation" className="sm:col-span-2"><textarea rows={3} maxLength={20000} value={forms.question.codingExplanation} onChange={(e) => setForm('question', 'codingExplanation', e.target.value)} /></Field>
        <Field label="Sample input"><textarea rows={3} maxLength={10000} value={forms.question.sampleInput} onChange={(e) => setForm('question', 'sampleInput', e.target.value)} /></Field>
        <Field label="Sample output"><textarea rows={3} maxLength={10000} value={forms.question.sampleOutput} onChange={(e) => setForm('question', 'sampleOutput', e.target.value)} /></Field>
      </>
    );
  }

  function setForm(type, key, value) {
    setForms((current) => ({ ...current, [type]: { ...current[type], [key]: value } }));
  }

  function changeQuestionType(questionType) {
    setForms((current) => ({
      ...current,
      question: {
        ...blankQuestion,
        questionType,
        questionText: current.question.questionText,
        difficulty: current.question.difficulty,
        marks: current.question.marks,
        studentVisible: current.question.studentVisible,
        active: current.question.active,
        order: current.question.order,
        tagsText: current.question.tagsText,
        examEligible: false
      }
    }));
  }

  function addOption() {
    if (forms.question.options.length >= 6) return;
    setForm('question', 'options', [...forms.question.options, '']);
  }

  function updateOption(index, value) {
    const options = forms.question.options.map((option, optionIndex) => optionIndex === index ? value : option);
    const correctOption = forms.question.correctOption !== '' && Number(forms.question.correctOption) >= options.length ? '' : forms.question.correctOption;
    setForms((current) => ({ ...current, question: { ...current.question, options, correctOption } }));
  }

  function removeOption(index) {
    if (forms.question.options.length <= 2) return;
    const options = forms.question.options.filter((_, optionIndex) => optionIndex !== index);
    const currentCorrect = forms.question.correctOption === '' ? '' : Number(forms.question.correctOption);
    const correctOption = currentCorrect === '' || currentCorrect === index ? '' : currentCorrect > index ? String(currentCorrect - 1) : String(currentCorrect);
    setForms((current) => ({ ...current, question: { ...current.question, options, correctOption } }));
  }

  function archiveButton(type, row, label = 'Deactivate') {
    const confirming = confirmArchive.type === type && confirmArchive.id === row.id;
    return (
      <button type="button" onClick={() => archiveRecord(type, row.id)} className="ml-2 rounded-md bg-red-50 px-3 py-1.5 font-medium text-red-700 hover:bg-red-100">
        {confirming ? `Confirm ${label}` : label}
      </button>
    );
  }

  function contentActions(kind, row) {
    return (
      <>
        <button type="button" onClick={() => setAssignmentManager({ kind, content: row })} className="rounded-md bg-teal-50 px-3 py-1.5 font-medium text-teal-800 hover:bg-teal-100">Manage Assignments</button>
        {archiveButton(kind, row)}
      </>
    );
  }

  function chapterActions(row) {
    return (
      <>
        <button type="button" onClick={() => { setSelectedChapterId(row.id); setActiveTab('notes'); }} className="rounded-md bg-slate-100 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-200">Notes</button>
        <button type="button" onClick={() => { setSelectedChapterId(row.id); setActiveTab('questions'); }} className="ml-2 rounded-md bg-slate-100 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-200">Questions</button>
        {archiveButton('chapter', row)}
      </>
    );
  }
}

function FilterBar({ filters, setFilters, fields, onClear }) {
  function update(key, value) {
    setFilters((current) => ({ ...current, page: 1, [key]: value }));
  }
  return (
    <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <div className="grid gap-3 md:grid-cols-4">
        {fields.includes('search') ? <Field label="Search"><input maxLength={100} value={filters.search || ''} onChange={(e) => update('search', e.target.value)} /></Field> : null}
        {fields.includes('questionType') ? <Field label="Type"><select value={filters.questionType || ''} onChange={(e) => update('questionType', e.target.value)}><option value="">All types</option>{questionTypes.map((type) => <option key={type} value={type}>{type}</option>)}</select></Field> : null}
        {fields.includes('difficulty') ? <Field label="Difficulty"><select value={filters.difficulty || ''} onChange={(e) => update('difficulty', e.target.value)}><option value="">All difficulties</option>{difficulties.map((difficulty) => <option key={difficulty} value={difficulty}>{difficulty}</option>)}</select></Field> : null}
        {fields.includes('active') ? <BooleanSelect label="Active" value={filters.active || ''} onChange={(value) => update('active', value)} /> : null}
        {fields.includes('published') ? <BooleanSelect label="Published" value={filters.published || ''} onChange={(value) => update('published', value)} /> : null}
        {fields.includes('studentVisible') ? <BooleanSelect label="Student visible" value={filters.studentVisible || ''} onChange={(value) => update('studentVisible', value)} /> : null}
        {fields.includes('examEligible') ? <BooleanSelect label="Exam eligible" value={filters.examEligible || ''} onChange={(value) => update('examEligible', value)} /> : null}
        {fields.includes('includeInactiveParents') ? <BooleanSelect label="Inactive parents" value={filters.includeInactiveParents || ''} onChange={(value) => update('includeInactiveParents', value)} trueLabel="Include" falseLabel="Hide" /> : null}
      </div>
      <button type="button" onClick={onClear} className="mt-3 rounded-md bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-200">Reset Filters</button>
    </section>
  );
}

function BooleanSelect({ label, value, onChange, trueLabel = 'Yes', falseLabel = 'No' }) {
  return (
    <Field label={label}>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Any</option>
        <option value="true">{trueLabel}</option>
        <option value="false">{falseLabel}</option>
      </select>
    </Field>
  );
}

function AdminForm({ title, children, onSubmit, submitLabel, submitting, editing, onCancel }) {
  return (
    <form onSubmit={onSubmit} noValidate className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h3 className="text-lg font-bold text-ink">{title}</h3>
        {editing ? <button type="button" onClick={onCancel} className="rounded-md bg-slate-100 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-200">Cancel</button> : null}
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

function CheckboxField({ label, checked, onChange, disabled = false }) {
  return (
    <label className={`flex items-center gap-2 rounded-md border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 ${disabled ? 'opacity-60' : ''}`}>
      <input className="w-auto" type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}

function ReadOnly({ label, value }) {
  return (
    <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
      <span className="block text-xs font-bold uppercase tracking-wide text-slate-500">{label}</span>
      <span className="font-semibold text-ink">{value || '-'}</span>
    </div>
  );
}

function MetricCard({ label, value }) {
  return (
    <article className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
      <p className="text-sm text-slate-500">{label}</p>
      <strong className="mt-2 block text-3xl text-ink">{value}</strong>
    </article>
  );
}

function EmptyState({ text }) {
  return <div className="rounded-lg border border-slate-200 bg-white p-5 text-center text-sm text-slate-500 shadow-sm">{text}</div>;
}

function LoadingState() {
  return <div className="rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-500 shadow-sm">Loading records...</div>;
}

function PlainPreview({ title, text }) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <h3 className="text-lg font-bold text-ink">{title}</h3>
      <pre className="mt-3 whitespace-pre-wrap break-words rounded-md bg-slate-50 p-3 text-sm leading-6 text-slate-700">{text}</pre>
    </section>
  );
}

function PaginationControls({ page, onPage }) {
  if (!page || page.totalPages <= 1) return null;
  return (
    <div className="flex items-center justify-end gap-3 rounded-lg border border-slate-200 bg-white p-3 text-sm shadow-sm">
      <button type="button" disabled={!page.hasPreviousPage} onClick={() => onPage(page.page - 1)} className="rounded-md bg-slate-100 px-3 py-2 font-semibold text-slate-700 hover:bg-slate-200 disabled:opacity-50">Previous</button>
      <span>Page {page.page} of {page.totalPages}</span>
      <button type="button" disabled={!page.hasNextPage} onClick={() => onPage(page.page + 1)} className="rounded-md bg-slate-100 px-3 py-2 font-semibold text-slate-700 hover:bg-slate-200 disabled:opacity-50">Next</button>
    </div>
  );
}

function subjectColumns() {
  return [
    { key: 'title', label: 'Title' },
    { key: 'slug', label: 'Slug' },
    { key: 'category', label: 'Category' },
    { key: 'order', label: 'Order' },
    { key: 'active', label: 'Status', render: (row) => <StatusBadge>{row.active ? 'Active' : 'Inactive'}</StatusBadge> }
  ];
}

function chapterColumns() {
  return [
    { key: 'title', label: 'Title' },
    { key: 'slug', label: 'Slug' },
    { key: 'description', label: 'Description', render: (row) => <PreviewText text={row.description} /> },
    { key: 'order', label: 'Order' },
    { key: 'active', label: 'Status', render: (row) => <StatusBadge>{row.active ? 'Active' : 'Inactive'}</StatusBadge> }
  ];
}

function noteColumns(openAssignments) {
  return [
    { key: 'title', label: 'Title' },
    { key: 'contentPreview', label: 'Preview', render: (row) => <PreviewText text={row.contentPreview || row.content} /> },
    { key: 'order', label: 'Order' },
    { key: 'published', label: 'Published', render: (row) => <StatusBadge>{row.published ? 'Published' : 'Draft'}</StatusBadge> },
    { key: 'assignmentCount', label: 'Used In', render: (row) => <button type="button" className="font-bold text-teal-700 underline" onClick={() => openAssignments(row)}>{row.assignmentCount || 0}</button> },
    { key: 'active', label: 'Status', render: (row) => <StatusBadge>{row.active ? 'Active' : 'Inactive'}</StatusBadge> }
  ];
}

function questionColumns(openAssignments) {
  return [
    { key: 'questionText', label: 'Question', render: (row) => <PreviewText text={row.questionText} /> },
    { key: 'questionType', label: 'Type' },
    { key: 'difficulty', label: 'Difficulty' },
    { key: 'marks', label: 'Marks' },
    { key: 'studentVisible', label: 'Visible', render: (row) => <StatusBadge>{row.studentVisible ? 'Yes' : 'No'}</StatusBadge> },
    { key: 'examEligible', label: 'Exam Eligible', render: (row) => <StatusBadge>{row.examEligible ? 'Yes' : 'No'}</StatusBadge> },
    { key: 'assignmentCount', label: 'Used In', render: (row) => <button type="button" className="font-bold text-teal-700 underline" onClick={() => openAssignments(row)}>{row.assignmentCount || 0}</button> },
    { key: 'active', label: 'Status', render: (row) => <StatusBadge>{row.active ? 'Active' : 'Inactive'}</StatusBadge> }
  ];
}

function assignmentColumns() {
  return [
    { key: 'subject', label: 'Subject', render: (row) => row.subject?.title || '-' },
    { key: 'chapter', label: 'Chapter', render: (row) => row.chapter?.title || '-' },
    { key: 'subjectOrder', label: 'Subject Order' },
    { key: 'chapterOrder', label: 'Chapter Order' },
    { key: 'active', label: 'Status', render: (row) => <StatusBadge>{row.active ? 'Active' : 'Inactive'}</StatusBadge> }
  ];
}

function normalizeRows(rows = []) {
  return Array.isArray(rows) ? rows.map((row) => ({ ...row, id: row.id || row._id, _id: row.id || row._id })) : [];
}

function pageFrom(data) {
  return {
    page: data.page || 1,
    limit: data.limit || 20,
    totalPages: data.totalPages || 1,
    hasPreviousPage: Boolean(data.hasPreviousPage),
    hasNextPage: Boolean(data.hasNextPage)
  };
}

function slugifyInput(value) {
  return String(value || '').toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
}

function isSafeSlug(value) {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
}

function pickSubject(row) {
  return { title: row.title || '', slug: row.slug || '', description: row.description || '', category: row.category || '', order: row.order || 0, active: row.active !== false };
}

function pickChapter(row) {
  return { title: row.title || '', slug: row.slug || '', description: row.description || '', order: row.order || 0, active: row.active !== false };
}

function pickNote(row) {
  return { title: row.title || '', summary: row.summary || '', content: row.content || '', codeExamples: row.codeExamples || '', order: row.order || 0, active: row.active !== false, published: Boolean(row.published) };
}

function pickQuestion(row) {
  return {
    ...blankQuestion,
    questionType: row.questionType || 'MCQ',
    questionText: row.questionText || '',
    difficulty: row.difficulty || 'Medium',
    marks: row.marks ?? 1,
    studentVisible: row.studentVisible !== false,
    examEligible: Boolean(row.examEligible),
    active: row.active !== false,
    order: row.order || 0,
    tagsText: Array.isArray(row.tags) ? row.tags.join(', ') : '',
    options: Array.isArray(row.options) && row.options.length >= 2 ? row.options : ['', ''],
    correctOption: row.correctOption === undefined || row.correctOption === null ? '' : String(row.correctOption),
    explanation: row.explanation || '',
    modelAnswer: row.modelAnswer || '',
    detailedAnswer: row.detailedAnswer || '',
    keyPointsText: Array.isArray(row.keyPoints) ? row.keyPoints.join('\n') : '',
    programmingLanguage: row.programmingLanguage || '',
    title: row.title || '',
    problemStatement: row.problemStatement || '',
    inputDescription: row.inputDescription || '',
    outputDescription: row.outputDescription || '',
    examples: row.examples || '',
    constraints: row.constraints || '',
    starterCode: row.starterCode || '',
    solutionCode: row.solutionCode || '',
    codingExplanation: row.codingExplanation || '',
    sampleInput: row.sampleInput || '',
    sampleOutput: row.sampleOutput || ''
  };
}

function pickAssignment(row) {
  return { chapterId: row.chapter?.id || '', subjectOrder: row.subjectOrder || 0, chapterOrder: row.chapterOrder || 0, active: row.active !== false };
}

function validateQuestion(form) {
  const type = form.questionType;
  if (!questionTypes.includes(type)) return 'Select a valid question type.';
  if (!form.questionText.trim()) return 'Question prompt is required.';
  const tags = parseLinesOrComma(form.tagsText);
  if (tags.length > 20) return 'Questions can have at most 20 tags.';
  if (tags.some((tag) => tag.length > 80)) return 'Each tag must be 80 characters or less.';
  if (form.examEligible && (type !== 'MCQ' || !form.active)) return 'Exam eligibility requires an active MCQ question.';
  if (type === 'MCQ') {
    const options = form.options.map((option) => option.trim());
    if (options.length < 2 || options.length > 6) return 'MCQ questions require 2 to 6 options.';
    if (options.some((option) => !option)) return 'MCQ options cannot be blank.';
    if (new Set(options.map((option) => option.toLowerCase())).size !== options.length) return 'MCQ options must be distinct.';
    if (form.correctOption === '') return 'Select the correct MCQ option.';
    const index = Number(form.correctOption);
    if (!Number.isInteger(index) || index < 0 || index >= options.length) return 'Correct option must match one current option.';
  }
  if (type === 'ShortAnswer' && !form.modelAnswer.trim()) return 'Model answer is required for ShortAnswer questions.';
  if (type === 'LongAnswer' && !form.detailedAnswer.trim()) return 'Detailed answer is required for LongAnswer questions.';
  if (type === 'Coding') {
    if (!form.title.trim()) return 'Coding title is required for Coding questions.';
    if (!form.programmingLanguage.trim()) return 'Programming language is required for Coding questions.';
    if (!form.problemStatement.trim()) return 'Problem statement is required for Coding questions.';
    if (!form.solutionCode.trim()) return 'Solution code is required for Coding questions.';
  }
  return '';
}

function questionPayload(form) {
  const common = {
    questionType: form.questionType,
    questionText: form.questionText.trim(),
    difficulty: form.difficulty,
    marks: Number(form.marks || 0),
    studentVisible: Boolean(form.studentVisible),
    examEligible: form.questionType === 'MCQ' && form.active ? Boolean(form.examEligible) : false,
    active: Boolean(form.active),
    order: Number(form.order || 0),
    tags: parseLinesOrComma(form.tagsText)
  };
  if (form.questionType === 'MCQ') {
    return {
      ...common,
      options: form.options.map((option) => option.trim()),
      correctOption: Number(form.correctOption),
      explanation: form.explanation.trim()
    };
  }
  if (form.questionType === 'ShortAnswer') return { ...common, modelAnswer: form.modelAnswer.trim() };
  if (form.questionType === 'LongAnswer') return { ...common, detailedAnswer: form.detailedAnswer.trim(), keyPoints: parseLines(form.keyPointsText) };
  return {
    ...common,
    title: form.title.trim(),
    programmingLanguage: form.programmingLanguage.trim(),
    problemStatement: form.problemStatement.trim(),
    inputDescription: form.inputDescription.trim(),
    outputDescription: form.outputDescription.trim(),
    examples: form.examples.trim(),
    constraints: form.constraints.trim(),
    starterCode: form.starterCode,
    solutionCode: form.solutionCode,
    codingExplanation: form.codingExplanation.trim(),
    sampleInput: form.sampleInput,
    sampleOutput: form.sampleOutput
  };
}

function parseLinesOrComma(value) {
  return String(value || '').split(/[\n,]/).map((item) => item.trim()).filter(Boolean);
}

function parseLines(value) {
  return String(value || '').split('\n').map((item) => item.trim()).filter(Boolean);
}

function PreviewText({ text }) {
  const value = String(text || '').trim();
  return <span className="block max-w-md whitespace-pre-line break-words">{value.length > 140 ? `${value.slice(0, 140)}...` : value || '-'}</span>;
}

function labelFor(type) {
  return {
    subject: 'Subject',
    chapter: 'Chapter',
    note: 'Shared note',
    question: 'Shared question',
    assignment: 'Course curriculum assignment'
  }[type] || 'Record';
}
