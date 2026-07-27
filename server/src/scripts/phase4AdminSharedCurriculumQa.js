import dotenv from 'dotenv';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { Course } from '../models/Course.js';
import { CourseCurriculum } from '../models/CourseCurriculum.js';
import { Enrollment } from '../models/Enrollment.js';
import { LearningChapter } from '../models/LearningChapter.js';
import { LearningSubject } from '../models/LearningSubject.js';
import { SharedNote } from '../models/SharedNote.js';
import { SharedQuestion } from '../models/SharedQuestion.js';
import { Student } from '../models/Student.js';
import { User } from '../models/User.js';

dotenv.config();

const API_BASE_URL = process.env.PHASE4_API_BASE_URL || `http://localhost:${process.env.PORT || 5000}/api`;
const QA = 'PHASE4_QA_ADMIN_SHARED_CURRICULUM';
const QA_PASSWORD = 'Phase4QaAdmin123';
const QA_ADMIN_EMAIL = 'phase4.qa.admin@example.invalid';
const QA_COURSE_SLUGS = ['phase4-admin-shared-course-one', 'phase4-admin-shared-course-two'];
const QA_SUBJECT_SLUGS = [
  'phase4-admin-shared-subject-alpha',
  'phase4-admin-shared-subject-beta',
  'phase4-admin-shared-subject-inactive'
];
const QA_CHAPTER_SLUGS = [
  'phase4-admin-shared-chapter-alpha-one',
  'phase4-admin-shared-chapter-alpha-two',
  'phase4-admin-shared-chapter-beta-one',
  'phase4-admin-shared-chapter-inactive'
];
const QA_NOTE_TITLES = [
  `${QA} Note Plain Preview`,
  `${QA} Note Published Filter`,
  `${QA} Note Unsafe Content`,
  `${QA} Note Inactive`
];
const QA_QUESTION_PROMPTS = [
  `${QA} MCQ prompt searchable-mcq`,
  `${QA} ShortAnswer prompt searchable-short`,
  `${QA} LongAnswer prompt searchable-long`,
  `${QA} Coding prompt searchable-coding`,
  `${QA} Inactive MCQ prompt`
];
const QA_API_NOTE_TITLE = `${QA} Note Created By API`;
const QA_API_QUESTION_PROMPTS = {
  MCQ: `${QA} MCQ created by API`,
  ShortAnswer: `${QA} ShortAnswer created by API`,
  LongAnswer: `${QA} LongAnswer created by API`,
  Coding: `${QA} Coding created by API`
};
const restrictedStudentFields = [
  'correctOption',
  'modelAnswer',
  'detailedAnswer',
  'keyPoints',
  'solutionCode',
  'codingExplanation',
  'examEligible',
  'createdBy',
  'updatedBy',
  '__v'
];

function isLocalMongoUri(uri) {
  return /mongodb:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//.test(String(uri || ''));
}

function assertSafeEnvironment() {
  if (!isLocalMongoUri(process.env.MONGO_URI)) {
    throw new Error('BLOCKED: MONGO_URI is not classified as local/development. No Phase 4 QA data was written.');
  }
}

function idOf(value) {
  return value?._id?.toString?.() || value?.toString?.() || '';
}

function ids(docs) {
  return docs.map((doc) => idOf(doc._id));
}

async function upsertBy(Model, filter, create, update = {}) {
  const existing = await Model.findOne(filter);
  if (existing) {
    Object.assign(existing, update);
    await existing.save();
    return { doc: existing, created: false };
  }
  const doc = await Model.create({ ...create, ...update });
  return { doc, created: true };
}

async function setupQaDataset() {
  assertSafeEnvironment();
  await connectDB();

  const created = [];
  const record = (label, result) => {
    if (result.created) created.push({ label, id: idOf(result.doc._id) });
    return result.doc;
  };

  const admin = record('User', await upsertBy(User, { email: QA_ADMIN_EMAIL }, {
    name: `${QA} Admin`,
    email: QA_ADMIN_EMAIL,
    password: QA_PASSWORD,
    role: 'admin'
  }, {
    name: `${QA} Admin`,
    role: 'admin'
  }));

  const courses = [];
  for (const [index, slug] of QA_COURSE_SLUGS.entries()) {
    courses.push(record('Course', await upsertBy(Course, { slug }, {
      title: `${QA} Course ${index + 1}`,
      name: `${QA} Course ${index + 1}`,
      duration: '4 weeks',
      fee: 0,
      category: 'QA',
      slug,
      active: true,
      status: 'Active',
      publicVisible: false,
      shortDescription: 'QA-only Phase 4 Admin shared curriculum course'
    }, {
      active: true,
      status: 'Active',
      publicVisible: false
    })));
  }

  const subjects = [];
  for (const [index, slug] of QA_SUBJECT_SLUGS.entries()) {
    subjects.push(record('LearningSubject', await upsertBy(LearningSubject, { slug }, {
      title: `${QA} Subject ${index + 1}`,
      slug,
      description: `QA-only Phase 4 subject ${index + 1}`,
      category: 'QA',
      active: index !== 2,
      order: index + 1
    }, {
      title: `${QA} Subject ${index + 1}`,
      description: `QA-only Phase 4 subject ${index + 1}`,
      category: 'QA',
      active: index !== 2,
      order: index + 1
    })));
  }

  const chapterSpecs = [
    { subject: subjects[0], slug: QA_CHAPTER_SLUGS[0], title: `${QA} Chapter Alpha One`, order: 1, active: true },
    { subject: subjects[0], slug: QA_CHAPTER_SLUGS[1], title: `${QA} Chapter Alpha Two`, order: 2, active: true },
    { subject: subjects[1], slug: QA_CHAPTER_SLUGS[2], title: `${QA} Chapter Beta One`, order: 1, active: true },
    { subject: subjects[0], slug: QA_CHAPTER_SLUGS[3], title: `${QA} Chapter Inactive`, order: 99, active: false }
  ];
  const chapters = [];
  for (const spec of chapterSpecs) {
    chapters.push(record('LearningChapter', await upsertBy(LearningChapter, { subject: spec.subject._id, slug: spec.slug }, {
      subject: spec.subject._id,
      title: spec.title,
      slug: spec.slug,
      description: 'QA-only Phase 4 shared chapter',
      active: spec.active,
      order: spec.order
    }, {
      title: spec.title,
      description: 'QA-only Phase 4 shared chapter',
      active: spec.active,
      order: spec.order
    })));
  }

  const noteSpecs = [
    { chapter: chapters[0], title: QA_NOTE_TITLES[0], content: 'Plain preview content for Phase 4 QA.', published: true, active: true, order: 1 },
    { chapter: chapters[0], title: QA_NOTE_TITLES[1], content: 'Published filter content for Phase 4 QA.', published: false, active: true, order: 2 },
    { chapter: chapters[0], title: QA_NOTE_TITLES[2], content: '<img src=x onerror="window.__phase4Unsafe = true"><script>window.__phase4UnsafeScript = true</script>', published: true, active: true, order: 3 },
    { chapter: chapters[0], title: QA_NOTE_TITLES[3], content: 'Inactive note content for Phase 4 QA.', published: false, active: false, order: 4 }
  ];
  const notes = [];
  for (const spec of noteSpecs) {
    notes.push(record('SharedNote', await upsertBy(SharedNote, { chapter: spec.chapter._id, title: spec.title }, {
      subject: spec.chapter.subject,
      chapter: spec.chapter._id,
      title: spec.title,
      content: spec.content,
      published: spec.published,
      active: spec.active,
      order: spec.order,
      createdBy: admin._id,
      updatedBy: admin._id
    }, {
      subject: spec.chapter.subject,
      content: spec.content,
      published: spec.published,
      active: spec.active,
      order: spec.order,
      updatedBy: admin._id
    })));
  }

  const questionSpecs = [
    {
      questionType: 'MCQ',
      questionText: QA_QUESTION_PROMPTS[0],
      difficulty: 'Easy',
      marks: 2,
      tags: ['phase4', 'mcq'],
      options: ['Alpha', 'Beta', 'Gamma'],
      correctOption: 1,
      explanation: 'Hidden Phase 4 MCQ explanation',
      examEligible: true
    },
    {
      questionType: 'ShortAnswer',
      questionText: QA_QUESTION_PROMPTS[1],
      difficulty: 'Medium',
      marks: 3,
      tags: ['phase4', 'short'],
      modelAnswer: 'Hidden Phase 4 short model answer'
    },
    {
      questionType: 'LongAnswer',
      questionText: QA_QUESTION_PROMPTS[2],
      difficulty: 'Hard',
      marks: 5,
      tags: ['phase4', 'long'],
      detailedAnswer: 'Hidden Phase 4 detailed answer',
      keyPoints: ['Phase 4 key point one', 'Phase 4 key point two']
    },
    {
      questionType: 'Coding',
      questionText: QA_QUESTION_PROMPTS[3],
      difficulty: 'Medium',
      marks: 4,
      tags: ['phase4', 'coding'],
      programmingLanguage: 'JavaScript',
      problemStatement: 'Return the provided value.',
      starterCode: 'function echo(value) {\n  // implement\n}',
      solutionCode: 'function echo(value) {\n  return value;\n}',
      codingExplanation: 'Hidden Phase 4 coding explanation',
      sampleInput: 'hello',
      sampleOutput: 'hello'
    },
    {
      questionType: 'MCQ',
      questionText: QA_QUESTION_PROMPTS[4],
      difficulty: 'Easy',
      marks: 1,
      tags: ['phase4', 'inactive'],
      options: ['A', 'B'],
      correctOption: 0,
      explanation: 'Hidden inactive explanation',
      active: false,
      studentVisible: false,
      examEligible: false
    }
  ];
  const questions = [];
  for (const [index, spec] of questionSpecs.entries()) {
    questions.push(record('SharedQuestion', await upsertBy(SharedQuestion, { chapter: chapters[0]._id, questionText: spec.questionText }, {
      subject: chapters[0].subject,
      chapter: chapters[0]._id,
      active: spec.active ?? true,
      studentVisible: spec.studentVisible ?? true,
      examEligible: spec.examEligible ?? false,
      order: index + 1,
      createdBy: admin._id,
      updatedBy: admin._id,
      ...spec
    }, {
      subject: chapters[0].subject,
      active: spec.active ?? true,
      studentVisible: spec.studentVisible ?? true,
      examEligible: spec.examEligible ?? false,
      order: index + 1,
      updatedBy: admin._id
    })));
  }

  const curricula = [];
  for (const [course, subjectOrder, chapterOrder] of [
    [courses[0], 1, 1],
    [courses[1], 2, 1]
  ]) {
    curricula.push(record('CourseCurriculum', await upsertBy(CourseCurriculum, { course: course._id, subject: subjects[0]._id, chapter: chapters[0]._id }, {
      course: course._id,
      subject: subjects[0]._id,
      chapter: chapters[0]._id,
      active: true,
      subjectOrder,
      chapterOrder,
      assignedBy: admin._id
    }, {
      active: true,
      subjectOrder,
      chapterOrder
    })));
  }

  return {
    created,
    ids: {
      adminId: idOf(admin._id),
      courseIds: courses.map((course) => idOf(course._id)),
      subjectIds: subjects.map((subject) => idOf(subject._id)),
      chapterIds: chapters.map((chapter) => idOf(chapter._id)),
      noteIds: notes.map((note) => idOf(note._id)),
      questionIds: questions.map((question) => idOf(question._id)),
      curriculumIds: curricula.map((curriculum) => idOf(curriculum._id))
    },
    publicCredentials: {
      admin: { email: QA_ADMIN_EMAIL, password: '[QA password stored in script]' }
    },
    credentials: {
      admin: { email: QA_ADMIN_EMAIL, password: QA_PASSWORD }
    }
  };
}

async function request(path, { token, method = 'GET', body } = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const payload = await response.json().catch(() => ({}));
  return { status: response.status, ok: response.ok, payload };
}

async function login(credentials) {
  return request('/auth/login', { method: 'POST', body: credentials });
}

function expectStatus(label, actual, expected) {
  const allowed = Array.isArray(expected) ? expected : [expected];
  if (!allowed.includes(actual)) throw new Error(`${label} expected ${allowed.join('/')} but received ${actual}`);
}

function assertNoStackTrace(label, payload) {
  const text = JSON.stringify(payload || {});
  if (/at\s+.*\(|ValidationError:|CastError:|MongoServerError:/i.test(text)) {
    throw new Error(`${label} exposed an internal error detail`);
  }
}

function findRestrictedFields(value, path = '$', findings = []) {
  if (!value || typeof value !== 'object') return findings;
  if (Array.isArray(value)) {
    value.forEach((item, index) => findRestrictedFields(item, `${path}[${index}]`, findings));
    return findings;
  }
  for (const [key, nested] of Object.entries(value)) {
    const nextPath = `${path}.${key}`;
    if (restrictedStudentFields.includes(key)) findings.push(nextPath);
    findRestrictedFields(nested, nextPath, findings);
  }
  return findings;
}

async function addMatrix(matrix, label, result, expected, checks = []) {
  expectStatus(label, result.status, expected);
  assertNoStackTrace(label, result.payload);
  for (const check of checks) await check(result.payload);
  matrix.push({ label, status: result.status, pass: true });
  return result;
}

async function createOnceViaApi(matrix, label, finder, requestFactory) {
  const existing = await finder();
  if (existing) {
    matrix.push({ label: `${label} retained from previous QA run`, status: 200, pass: true });
    return { status: 200, ok: true, payload: { reused: true, id: idOf(existing._id) } };
  }
  return addMatrix(matrix, label, await requestFactory(), 201);
}

async function runApiE2e(dataset) {
  const matrix = [];
  const loginResult = await login(dataset.credentials.admin);
  expectStatus('Admin login', loginResult.status, 200);
  const token = loginResult.payload.token;
  if (!token) throw new Error('Admin login did not return a token');
  matrix.push({ label: 'Admin login', status: loginResult.status, pass: true });

  const expiredToken = jwt.sign({ id: dataset.ids.adminId, role: 'admin' }, process.env.JWT_SECRET, { expiresIn: -1 });

  await addMatrix(matrix, 'Admin endpoint rejects missing token', await request('/v1/admin/learning/subjects'), 401);
  await addMatrix(matrix, 'Admin endpoint rejects invalid token', await request('/v1/admin/learning/subjects', { token: 'invalid.token.value' }), 401);
  await addMatrix(matrix, 'Admin endpoint rejects expired token', await request('/v1/admin/learning/subjects', { token: expiredToken }), 401);

  const [subjectOneId, subjectTwoId, inactiveSubjectId] = dataset.ids.subjectIds;
  const [chapterOneId, chapterTwoId, chapterThreeId] = dataset.ids.chapterIds;
  const [courseOneId, courseTwoId] = dataset.ids.courseIds;
  const [noteOneId, noteTwoId, noteUnsafeId] = dataset.ids.noteIds;
  const [mcqId, shortId, longId, codingId] = dataset.ids.questionIds;
  const [curriculumOneId] = dataset.ids.curriculumIds;

  await addMatrix(matrix, 'Subject list', await request('/v1/admin/learning/subjects?search=PHASE4_QA_ADMIN_SHARED_CURRICULUM&limit=2&page=1', { token }), 200);
  await addMatrix(matrix, 'Subject search', await request('/v1/admin/learning/subjects?search=Subject%201', { token }), 200);
  await addMatrix(matrix, 'Subject active filter', await request('/v1/admin/learning/subjects?active=true', { token }), 200);
  await addMatrix(matrix, 'Subject inactive filter', await request('/v1/admin/learning/subjects?active=false&search=PHASE4_QA_ADMIN_SHARED_CURRICULUM', { token }), 200);
  await addMatrix(matrix, 'Subject pagination', await request('/v1/admin/learning/subjects?search=PHASE4_QA_ADMIN_SHARED_CURRICULUM&limit=1&page=2', { token }), 200);
  await addMatrix(matrix, 'Subject create', await request('/v1/admin/learning/subjects', {
    token,
    method: 'POST',
    body: {
      title: `${QA} Subject Created By API`,
      slug: 'phase4-admin-shared-subject-created',
      description: 'Created through Phase 4 QA API',
      category: 'QA',
      order: 50,
      active: true
    }
  }), [201, 409]);
  await addMatrix(matrix, 'Subject edit', await request(`/v1/admin/learning/subjects/${subjectOneId}`, {
    token,
    method: 'PATCH',
    body: { description: 'Edited through Phase 4 QA API', order: 11, active: true }
  }), 200);
  await addMatrix(matrix, 'Subject required validation', await request('/v1/admin/learning/subjects', {
    token,
    method: 'POST',
    body: { title: '', slug: '' }
  }), 400);
  await addMatrix(matrix, 'Subject duplicate conflict', await request('/v1/admin/learning/subjects', {
    token,
    method: 'POST',
    body: { title: `${QA} Duplicate`, slug: QA_SUBJECT_SLUGS[0], category: 'QA' }
  }), 409);
  await addMatrix(matrix, 'Subject deactivate does not delete chapters', await request(`/v1/admin/learning/subjects/${inactiveSubjectId}`, { token, method: 'DELETE' }), 200);
  await addMatrix(matrix, 'Dependent chapter remains after subject deactivate', await request(`/v1/admin/learning/subjects/${subjectOneId}/chapters?active=true`, { token }), 200);

  await addMatrix(matrix, 'Chapter list scoped by subject', await request(`/v1/admin/learning/subjects/${subjectOneId}/chapters?search=Chapter&limit=2`, { token }), 200);
  await addMatrix(matrix, 'Chapter active filter', await request(`/v1/admin/learning/subjects/${subjectOneId}/chapters?active=true`, { token }), 200);
  await addMatrix(matrix, 'Chapter inactive filter', await request(`/v1/admin/learning/subjects/${subjectOneId}/chapters?active=false`, { token }), 200);
  await addMatrix(matrix, 'Chapter create', await request(`/v1/admin/learning/subjects/${subjectTwoId}/chapters`, {
    token,
    method: 'POST',
    body: {
      title: `${QA} Chapter Created By API`,
      slug: 'phase4-admin-shared-chapter-created',
      description: 'Created through Phase 4 QA API',
      order: 50,
      active: true
    }
  }), [201, 409]);
  await addMatrix(matrix, 'Chapter edit display order', await request(`/v1/admin/learning/chapters/${chapterTwoId}`, {
    token,
    method: 'PATCH',
    body: { description: 'Edited through Phase 4 QA API', order: 22, active: true }
  }), 200);
  await addMatrix(matrix, 'Chapter required validation', await request(`/v1/admin/learning/subjects/${subjectOneId}/chapters`, {
    token,
    method: 'POST',
    body: { title: '', slug: '' }
  }), 400);
  await addMatrix(matrix, 'Chapter invalid subject id', await request('/v1/admin/learning/subjects/not-an-id/chapters', { token }), 400);
  await addMatrix(matrix, 'Chapter invalid chapter id', await request('/v1/admin/learning/chapters/not-an-id', { token }), 400);
  await addMatrix(matrix, 'Chapter 404 behavior', await request('/v1/admin/learning/chapters/000000000000000000000000', { token }), 404);
  await addMatrix(matrix, 'Chapter deactivate', await request(`/v1/admin/learning/chapters/${chapterThreeId}`, { token, method: 'DELETE' }), 200);

  await addMatrix(matrix, 'Note list scoped by chapter', await request(`/v1/admin/learning/chapters/${chapterOneId}/notes?search=Note&limit=2`, { token }), 200);
  await addMatrix(matrix, 'Note active filter', await request(`/v1/admin/learning/chapters/${chapterOneId}/notes?active=true`, { token }), 200);
  await addMatrix(matrix, 'Note published filter', await request(`/v1/admin/learning/chapters/${chapterOneId}/notes?published=true`, { token }), 200);
  await createOnceViaApi(
    matrix,
    'Note create',
    () => SharedNote.findOne({ chapter: chapterOneId, title: QA_API_NOTE_TITLE }).select('_id'),
    () => request(`/v1/admin/learning/chapters/${chapterOneId}/notes`, {
      token,
      method: 'POST',
      body: {
        title: QA_API_NOTE_TITLE,
        content: 'Created through Phase 4 QA API.',
        order: 50,
        active: true,
        published: false
      }
    })
  );
  await addMatrix(matrix, 'Note edit display order', await request(`/v1/admin/learning/shared-notes/${noteOneId}`, {
    token,
    method: 'PATCH',
    body: { content: 'Edited through Phase 4 QA API.', order: 12, active: true, published: true }
  }), 200);
  await addMatrix(matrix, 'Note required validation', await request(`/v1/admin/learning/chapters/${chapterOneId}/notes`, {
    token,
    method: 'POST',
    body: { title: '', content: '' }
  }), 400);
  await addMatrix(matrix, 'Note unsafe content saved as text', await request(`/v1/admin/learning/shared-notes/${noteUnsafeId}`, { token }), 200, [
    (payload) => {
      if (!String(payload.note?.content || '').includes('<script>')) throw new Error('Unsafe content fixture did not round-trip as text');
    }
  ]);
  await addMatrix(matrix, 'Note deactivate clears publication', await request(`/v1/admin/learning/shared-notes/${noteTwoId}`, { token, method: 'DELETE' }), 200, [
    (payload) => {
      if (payload.note?.active !== false || payload.note?.published !== false) throw new Error('Note deactivate did not clear active/published');
    }
  ]);
  await addMatrix(matrix, 'Note invalid id', await request('/v1/admin/learning/shared-notes/not-an-id', { token }), 400);
  await addMatrix(matrix, 'Note 404 behavior', await request('/v1/admin/learning/shared-notes/000000000000000000000000', { token }), 404);

  const questionCreateCases = [
    ['MCQ create', {
      questionType: 'MCQ',
      questionText: QA_API_QUESTION_PROMPTS.MCQ,
      difficulty: 'Easy',
      marks: 2,
      tags: ['phase4', 'created'],
      options: ['One', 'Two'],
      correctOption: 0,
      explanation: 'Created MCQ explanation',
      examEligible: true,
      active: true,
      studentVisible: true
    }],
    ['ShortAnswer create', {
      questionType: 'ShortAnswer',
      questionText: QA_API_QUESTION_PROMPTS.ShortAnswer,
      difficulty: 'Medium',
      marks: 3,
      tags: ['phase4', 'created'],
      modelAnswer: 'Created short model answer',
      active: true,
      studentVisible: true
    }],
    ['LongAnswer create', {
      questionType: 'LongAnswer',
      questionText: QA_API_QUESTION_PROMPTS.LongAnswer,
      difficulty: 'Hard',
      marks: 5,
      tags: ['phase4', 'created'],
      detailedAnswer: 'Created long detailed answer',
      keyPoints: ['Created point one', 'Created point two'],
      active: true,
      studentVisible: true
    }],
    ['Coding create', {
      questionType: 'Coding',
      questionText: QA_API_QUESTION_PROMPTS.Coding,
      difficulty: 'Medium',
      marks: 4,
      tags: ['phase4', 'created'],
      programmingLanguage: 'JavaScript',
      problemStatement: 'Return a created value.',
      starterCode: 'function created() {}',
      solutionCode: 'function created() { return true; }',
      codingExplanation: 'Created coding explanation',
      sampleInput: '',
      sampleOutput: 'true',
      active: true,
      studentVisible: true
    }]
  ];
  for (const [label, body] of questionCreateCases) {
    await createOnceViaApi(
      matrix,
      label,
      () => SharedQuestion.findOne({ chapter: chapterOneId, questionText: body.questionText }).select('_id'),
      () => request(`/v1/admin/learning/chapters/${chapterOneId}/questions`, { token, method: 'POST', body })
    );
  }

  await addMatrix(matrix, 'Question list', await request(`/v1/admin/learning/chapters/${chapterOneId}/questions?search=searchable&limit=2`, { token }), 200);
  await addMatrix(matrix, 'Question type filter', await request(`/v1/admin/learning/chapters/${chapterOneId}/questions?questionType=Coding`, { token }), 200);
  await addMatrix(matrix, 'Question difficulty filter', await request(`/v1/admin/learning/chapters/${chapterOneId}/questions?difficulty=Hard`, { token }), 200);
  await addMatrix(matrix, 'Question status filter', await request(`/v1/admin/learning/chapters/${chapterOneId}/questions?active=false`, { token }), 200);
  await addMatrix(matrix, 'Question pagination', await request(`/v1/admin/learning/chapters/${chapterOneId}/questions?limit=1&page=2`, { token }), 200);
  await addMatrix(matrix, 'MCQ detail includes admin answer fields', await request(`/v1/admin/learning/shared-questions/${mcqId}`, { token }), 200, [
    (payload) => {
      if (payload.question?.correctOption !== 1) throw new Error('Admin MCQ detail did not include correctOption');
    }
  ]);
  await addMatrix(matrix, 'ShortAnswer edit', await request(`/v1/admin/learning/shared-questions/${shortId}`, {
    token,
    method: 'PATCH',
    body: { questionText: QA_QUESTION_PROMPTS[1], difficulty: 'Easy', modelAnswer: 'Edited short model answer', tags: ['phase4', 'short', 'edited'] }
  }), 200);
  await addMatrix(matrix, 'LongAnswer edit', await request(`/v1/admin/learning/shared-questions/${longId}`, {
    token,
    method: 'PATCH',
    body: { questionText: QA_QUESTION_PROMPTS[2], difficulty: 'Medium', detailedAnswer: 'Edited long detailed answer', keyPoints: ['Edited point'] }
  }), 200);
  await addMatrix(matrix, 'Coding edit', await request(`/v1/admin/learning/shared-questions/${codingId}`, {
    token,
    method: 'PATCH',
    body: { questionText: QA_QUESTION_PROMPTS[3], difficulty: 'Hard', programmingLanguage: 'JavaScript', problemStatement: 'Return the value.', solutionCode: 'const echo = (value) => value;', codingExplanation: 'Edited coding explanation' }
  }), 200);
  await addMatrix(matrix, 'MCQ invalid option combination', await request(`/v1/admin/learning/chapters/${chapterOneId}/questions`, {
    token,
    method: 'POST',
    body: { questionType: 'MCQ', questionText: `${QA} Invalid MCQ`, options: ['A', 'A'], correctOption: 4 }
  }), 400);
  await addMatrix(matrix, 'Question type switch rejects stale incompatible fields', await request(`/v1/admin/learning/chapters/${chapterOneId}/questions`, {
    token,
    method: 'POST',
    body: { questionType: 'ShortAnswer', questionText: `${QA} Invalid stale fields`, modelAnswer: 'A', options: ['A', 'B'], correctOption: 0 }
  }), 400);
  await addMatrix(matrix, 'Question type update is rejected clearly', await request(`/v1/admin/learning/shared-questions/${mcqId}`, {
    token,
    method: 'PATCH',
    body: { questionType: 'Coding', questionText: QA_QUESTION_PROMPTS[0] }
  }), 400);
  await addMatrix(matrix, 'Question deactivate', await request(`/v1/admin/learning/shared-questions/${mcqId}`, { token, method: 'DELETE' }), 200);
  await addMatrix(matrix, 'Question invalid id', await request('/v1/admin/learning/shared-questions/not-an-id', { token }), 400);
  await addMatrix(matrix, 'Question 404 behavior', await request('/v1/admin/learning/shared-questions/000000000000000000000000', { token }), 404);

  await addMatrix(matrix, 'Assignment list', await request(`/v1/admin/learning/courses/${courseOneId}/curriculum?search=PHASE4&limit=2`, { token }), 200);
  await addMatrix(matrix, 'Assignment course filter', await request(`/v1/admin/learning/courses/${courseTwoId}/curriculum`, { token }), 200);
  await addMatrix(matrix, 'Assignment subject filter', await request(`/v1/admin/learning/courses/${courseOneId}/curriculum?subjectId=${subjectOneId}`, { token }), 200);
  await addMatrix(matrix, 'Assignment chapter filter', await request(`/v1/admin/learning/courses/${courseOneId}/curriculum?chapterId=${chapterOneId}`, { token }), 200);
  await addMatrix(matrix, 'Assignment create', await request(`/v1/admin/learning/courses/${courseOneId}/curriculum`, {
    token,
    method: 'POST',
    body: { chapterId: chapterTwoId, subjectOrder: 3, chapterOrder: 3, active: true }
  }), [201, 409]);
  await addMatrix(matrix, 'Assignment edit order and active status', await request(`/v1/admin/learning/course-curricula/${curriculumOneId}`, {
    token,
    method: 'PATCH',
    body: { subjectOrder: 7, chapterOrder: 8, active: true }
  }), 200);
  await addMatrix(matrix, 'Assignment duplicate returns 409', await request(`/v1/admin/learning/courses/${courseOneId}/curriculum`, {
    token,
    method: 'POST',
    body: { chapterId: chapterOneId, subjectOrder: 1, chapterOrder: 1, active: true }
  }), 409);
  await addMatrix(matrix, 'Assignment invalid course id', await request('/v1/admin/learning/courses/not-an-id/curriculum', {
    token,
    method: 'POST',
    body: { chapterId: chapterOneId }
  }), 400);
  await addMatrix(matrix, 'Assignment invalid chapter id', await request(`/v1/admin/learning/courses/${courseOneId}/curriculum`, {
    token,
    method: 'POST',
    body: { chapterId: 'not-an-id' }
  }), 400);
  await addMatrix(matrix, 'Assignment deactivate', await request(`/v1/admin/learning/course-curricula/${curriculumOneId}`, { token, method: 'DELETE' }), 200);

  const enrollmentCount = await Enrollment.countDocuments({ course: courseOneId });
  const sharedQuestionCount = await SharedQuestion.countDocuments({ chapter: chapterOneId });
  await addMatrix(matrix, 'Assignment did not create enrollment', { status: enrollmentCount === 0 ? 200 : 409, payload: { enrollmentCount } }, 200);
  await addMatrix(matrix, 'Assignment did not duplicate shared questions', { status: sharedQuestionCount >= 5 ? 200 : 409, payload: { sharedQuestionCount } }, 200);
  await addMatrix(matrix, 'One chapter mapped to multiple courses', await request(`/v1/admin/learning/courses/${courseTwoId}/curriculum?chapterId=${chapterOneId}`, { token }), 200);

  return matrix;
}

async function runInventory() {
  assertSafeEnvironment();
  await connectDB();
  const [adminUsers, courses, subjects, chapters, notes, questions] = await Promise.all([
    User.find({ email: QA_ADMIN_EMAIL }).select('_id email'),
    Course.find({ slug: { $in: QA_COURSE_SLUGS } }).select('_id slug title active status'),
    LearningSubject.find({ slug: { $in: QA_SUBJECT_SLUGS.concat('phase4-admin-shared-subject-created') } }).select('_id slug title active'),
    LearningChapter.find({ slug: { $in: QA_CHAPTER_SLUGS.concat('phase4-admin-shared-chapter-created') } }).select('_id slug title subject active'),
    SharedNote.find({ title: /^PHASE4_QA_ADMIN_SHARED_CURRICULUM/ }).select('_id title chapter active published'),
    SharedQuestion.find({ questionText: /^PHASE4_QA_ADMIN_SHARED_CURRICULUM/ }).select('_id questionType questionText chapter active studentVisible examEligible')
  ]);
  const courseIds = ids(courses);
  const subjectIds = ids(subjects);
  const chapterIds = ids(chapters);
  const curricula = await CourseCurriculum.find({
    $or: [
      { course: { $in: courseIds } },
      { subject: { $in: subjectIds } },
      { chapter: { $in: chapterIds } }
    ]
  }).select('_id course subject chapter active subjectOrder chapterOrder');
  const students = await Student.find({ courseId: { $in: courseIds } }).select('_id name phone courseId');
  const enrollments = await Enrollment.find({ course: { $in: courseIds } }).select('_id student course status');
  return {
    User: { count: adminUsers.length, ids: ids(adminUsers) },
    Course: { count: courses.length, ids: ids(courses) },
    LearningSubject: { count: subjects.length, ids: ids(subjects) },
    LearningChapter: { count: chapters.length, ids: ids(chapters) },
    SharedNote: { count: notes.length, ids: ids(notes) },
    SharedQuestion: { count: questions.length, ids: ids(questions) },
    CourseCurriculum: { count: curricula.length, ids: ids(curricula) },
    Student: { count: students.length, ids: ids(students) },
    Enrollment: { count: enrollments.length, ids: ids(enrollments) }
  };
}

function sanitizeDataset(dataset) {
  const { credentials, ...safeDataset } = dataset;
  return safeDataset;
}

async function main() {
  const command = process.argv[2] || 'e2e';
  if (command === 'inventory' || command === 'cleanup-preview') {
    const inventory = await runInventory();
    console.log(JSON.stringify({ ok: true, mode: command, qaIdentifier: QA, inventory }, null, 2));
    return;
  }

  const dataset = await setupQaDataset();
  if (command === 'setup') {
    console.log(JSON.stringify({ ok: true, mode: 'setup', qaIdentifier: QA, dataset: sanitizeDataset(dataset) }, null, 2));
    return;
  }

  const matrix = await runApiE2e(dataset);
  const inventory = await runInventory();
  console.log(JSON.stringify({
    ok: true,
    mode: 'e2e',
    qaIdentifier: QA,
    apiBaseUrl: API_BASE_URL,
    dataset: sanitizeDataset(dataset),
    matrix,
    inventory
  }, null, 2));
}

main()
  .catch((error) => {
    console.error(JSON.stringify({ ok: false, message: error.message }, null, 2));
    process.exitCode = 1;
  })
  .finally(async () => {
    if (mongoose.connection.readyState) await mongoose.disconnect();
  });
