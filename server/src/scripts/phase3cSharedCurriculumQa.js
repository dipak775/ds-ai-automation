import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { Course } from '../models/Course.js';
import { Chapter } from '../models/Chapter.js';
import { CourseCurriculum } from '../models/CourseCurriculum.js';
import { CourseModule } from '../models/CourseModule.js';
import { Enrollment } from '../models/Enrollment.js';
import { ExamAttempt } from '../models/ExamAttempt.js';
import { LearningChapter } from '../models/LearningChapter.js';
import { LearningSubject } from '../models/LearningSubject.js';
import { SharedNote } from '../models/SharedNote.js';
import { SharedQuestion } from '../models/SharedQuestion.js';
import { Note } from '../models/Note.js';
import { Question } from '../models/Question.js';
import { Result } from '../models/Result.js';
import { Student } from '../models/Student.js';
import { StudentAccount } from '../models/StudentAccount.js';
import { User } from '../models/User.js';

dotenv.config();

const API_BASE_URL = process.env.PHASE3C_API_BASE_URL || `http://localhost:${process.env.PORT || 5000}/api/v1/student`;
const QA = 'PHASE3C_QA_SHARED_CURRICULUM';
const QA_PASSWORD = 'Phase3cQa123';
const QA_PHONES = ['9100003001', '9100003002', '9100003003', '9100003004'];
const QA_EMAILS = [
  'phase3c.student@example.invalid',
  'phase3c.noenrollment@example.invalid',
  'phase3c.disabled@example.invalid',
  'phase3c.expired@example.invalid'
];
const QA_COURSE_SLUG = 'phase3c-shared-course';
const QA_SUBJECT_SLUG = 'phase3c-shared-subject';
const QA_CHAPTER_SLUGS = ['phase3c-shared-chapter-one', 'phase3c-shared-chapter-two', 'phase3c-unassigned-chapter'];
const QA_NOTE_TITLES = [`${QA} Note 1`, `${QA} Note 2`, `${QA} Note 3`, `${QA} Hidden Note`];
const QA_QUESTION_TEXTS = [
  `${QA} MCQ prompt searchable-alpha`,
  `${QA} Short answer prompt searchable-beta`,
  `${QA} Long answer prompt searchable-gamma`,
  `${QA} Coding prompt searchable-delta`,
  `${QA} Hidden MCQ`
];
const restrictedFields = [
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
    throw new Error('BLOCKED: MONGO_URI is not classified as local/development. No QA data was written.');
  }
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

function ids(docs) {
  return docs.map((doc) => doc._id.toString());
}

async function cleanupTargets() {
  const [adminUsers, students, accounts, course, subject, sharedChapters, legacyModules] = await Promise.all([
    User.find({ email: 'phase3c.qa.admin@example.invalid' }).select('_id email'),
    Student.find({ $or: [{ phone: { $in: QA_PHONES } }, { email: { $in: QA_EMAILS } }] }).select('_id phone email'),
    StudentAccount.find({ phoneNormalized: { $in: QA_PHONES } }).select('_id student phoneNormalized'),
    Course.findOne({ slug: QA_COURSE_SLUG }).select('_id slug title'),
    LearningSubject.findOne({ slug: QA_SUBJECT_SLUG }).select('_id slug title'),
    LearningChapter.find({ slug: { $in: QA_CHAPTER_SLUGS } }).select('_id slug subject title'),
    CourseModule.find({ title: `${QA} Legacy Module` }).select('_id course title')
  ]);

  const studentIds = ids(students);
  const accountStudentIds = accounts.map((account) => account.student?.toString()).filter(Boolean);
  const courseIds = course ? [course._id] : [];
  const subjectIds = subject ? [subject._id] : [];
  const sharedChapterIds = ids(sharedChapters);
  const legacyModuleIds = ids(legacyModules);

  const [enrollments, curricula, sharedNotes, sharedQuestions, legacyChapters, legacyNotes, legacyQuestions, attempts, results] = await Promise.all([
    Enrollment.find({
      $or: [
        { student: { $in: studentIds } },
        { student: { $in: accountStudentIds } },
        ...(course ? [{ course: course._id }] : [])
      ]
    }).select('_id student course status'),
    CourseCurriculum.find({
      $or: [
        ...(course ? [{ course: course._id }] : []),
        ...(subject ? [{ subject: subject._id }] : []),
        { chapter: { $in: sharedChapterIds } }
      ]
    }).select('_id course subject chapter active'),
    SharedNote.find({ title: { $in: QA_NOTE_TITLES } }).select('_id title chapter'),
    SharedQuestion.find({ questionText: { $in: QA_QUESTION_TEXTS } }).select('_id questionText chapter'),
    Chapter.find({ title: `${QA} Legacy Chapter` }).select('_id course module title'),
    Note.find({ title: `${QA} Legacy Note` }).select('_id course module chapter title'),
    Question.find({ questionText: `${QA} Legacy Exam MCQ` }).select('_id course module chapter questionText'),
    ExamAttempt.find({
      $or: [
        { student: { $in: studentIds } },
        ...(course ? [{ course: course._id }] : []),
        { module: { $in: legacyModuleIds } }
      ]
    }).select('_id student course module chapter status'),
    Result.find({
      $or: [
        { student: { $in: studentIds } },
        ...(course ? [{ course: course._id }] : [])
      ]
    }).select('_id student course examAttempt')
  ]);

  const rows = [
    { label: 'Result', model: Result, docs: results },
    { label: 'ExamAttempt', model: ExamAttempt, docs: attempts },
    { label: 'StudentAccount', model: StudentAccount, docs: accounts },
    { label: 'Enrollment', model: Enrollment, docs: enrollments },
    { label: 'SharedQuestion', model: SharedQuestion, docs: sharedQuestions },
    { label: 'SharedNote', model: SharedNote, docs: sharedNotes },
    { label: 'Question', model: Question, docs: legacyQuestions },
    { label: 'Note', model: Note, docs: legacyNotes },
    { label: 'CourseCurriculum', model: CourseCurriculum, docs: curricula },
    { label: 'Chapter', model: Chapter, docs: legacyChapters },
    { label: 'CourseModule', model: CourseModule, docs: legacyModules },
    { label: 'LearningChapter', model: LearningChapter, docs: sharedChapters },
    { label: 'LearningSubject', model: LearningSubject, docs: subject ? [subject] : [] },
    { label: 'Student', model: Student, docs: students },
    { label: 'Course', model: Course, docs: course ? [course] : [] },
    { label: 'User', model: User, docs: adminUsers }
  ];

  return rows.map((row) => ({
    ...row,
    ids: ids(row.docs)
  }));
}

function summarizeCleanupTargets(targets) {
  return targets.map(({ label, ids: targetIds }) => ({
    collection: label,
    count: targetIds.length,
    ids: targetIds
  }));
}

async function runCleanupPreview() {
  assertSafeEnvironment();
  await connectDB();
  const targets = await cleanupTargets();
  console.log(JSON.stringify({
    ok: true,
    mode: 'cleanup-preview',
    qaIdentifier: QA,
    targets: summarizeCleanupTargets(targets)
  }, null, 2));
}

async function runCleanup() {
  assertSafeEnvironment();
  if (process.argv[3] !== '--confirm-phase3c-qa-cleanup') {
    throw new Error('BLOCKED: cleanup requires --confirm-phase3c-qa-cleanup. Run cleanup-preview first and verify every target.');
  }

  await connectDB();
  const targets = await cleanupTargets();
  const before = summarizeCleanupTargets(targets);
  const deleted = [];
  for (const target of targets) {
    if (!target.ids.length) {
      deleted.push({ collection: target.label, deletedCount: 0 });
      continue;
    }
    const result = await target.model.deleteMany({ _id: { $in: target.ids } });
    deleted.push({ collection: target.label, deletedCount: result.deletedCount || 0 });
  }

  const remaining = summarizeCleanupTargets(await cleanupTargets());
  const remainingCount = remaining.reduce((sum, row) => sum + row.count, 0);
  if (remainingCount) throw new Error('Cleanup did not remove all targeted Phase 3C QA records. Inspect cleanup-preview output.');

  console.log(JSON.stringify({
    ok: true,
    mode: 'cleanup',
    qaIdentifier: QA,
    before,
    deleted,
    remaining
  }, null, 2));
}

async function setupQaDataset() {
  assertSafeEnvironment();
  await connectDB();

  const created = [];
  const record = (label, result) => {
    if (result.created) created.push({ label, id: result.doc._id.toString() });
    return result.doc;
  };

  const admin = record('User', await upsertBy(User, { email: 'phase3c.qa.admin@example.invalid' }, {
    name: `${QA} Admin`,
    email: 'phase3c.qa.admin@example.invalid',
    password: QA_PASSWORD,
    role: 'admin'
  }));

  const course = record('Course', await upsertBy(Course, { slug: 'phase3c-shared-course' }, {
    title: `${QA} Course`,
    name: `${QA} Course`,
    duration: '4 weeks',
    fee: 0,
    category: 'QA',
    slug: 'phase3c-shared-course',
    active: true,
    status: 'Active',
    publicVisible: false,
    shortDescription: 'QA-only shared curriculum course'
  }, {
    active: true,
    status: 'Active',
    publicVisible: false
  }));

  const subject = record('LearningSubject', await upsertBy(LearningSubject, { slug: 'phase3c-shared-subject' }, {
    title: `${QA} Subject`,
    slug: 'phase3c-shared-subject',
    description: 'QA-only shared subject',
    category: 'QA',
    active: true,
    order: 1
  }, {
    active: true
  }));

  const chapterOne = record('LearningChapter', await upsertBy(LearningChapter, { subject: subject._id, slug: 'phase3c-shared-chapter-one' }, {
    subject: subject._id,
    title: `${QA} Chapter One`,
    slug: 'phase3c-shared-chapter-one',
    description: 'QA-only shared chapter one',
    active: true,
    order: 1
  }, {
    active: true
  }));

  const chapterTwo = record('LearningChapter', await upsertBy(LearningChapter, { subject: subject._id, slug: 'phase3c-shared-chapter-two' }, {
    subject: subject._id,
    title: `${QA} Chapter Two`,
    slug: 'phase3c-shared-chapter-two',
    description: 'QA-only shared chapter two',
    active: true,
    order: 2
  }, {
    active: true
  }));

  const blockedChapter = record('LearningChapter', await upsertBy(LearningChapter, { subject: subject._id, slug: 'phase3c-unassigned-chapter' }, {
    subject: subject._id,
    title: `${QA} Unassigned Chapter`,
    slug: 'phase3c-unassigned-chapter',
    description: 'QA-only unassigned chapter',
    active: true,
    order: 99
  }, {
    active: true
  }));

  for (const [chapter, subjectOrder, chapterOrder] of [[chapterOne, 1, 1], [chapterTwo, 1, 2]]) {
    record('CourseCurriculum', await upsertBy(CourseCurriculum, { course: course._id, subject: subject._id, chapter: chapter._id }, {
      course: course._id,
      subject: subject._id,
      chapter: chapter._id,
      active: true,
      subjectOrder,
      chapterOrder,
      assignedBy: admin._id
    }, {
      active: true,
      subjectOrder,
      chapterOrder
    }));
  }

  record('InactiveCourseCurriculum', await upsertBy(CourseCurriculum, { course: course._id, subject: subject._id, chapter: blockedChapter._id }, {
    course: course._id,
    subject: subject._id,
    chapter: blockedChapter._id,
    active: false,
    subjectOrder: 9,
    chapterOrder: 9,
    assignedBy: admin._id
  }, {
    active: false
  }));

  const notes = [];
  for (const [index, chapter] of [chapterOne, chapterOne, chapterTwo].entries()) {
    const note = record('SharedNote', await upsertBy(SharedNote, { chapter: chapter._id, title: `${QA} Note ${index + 1}` }, {
      subject: subject._id,
      chapter: chapter._id,
      title: `${QA} Note ${index + 1}`,
      content: `QA-only shared note content ${index + 1}`,
      published: true,
      active: true,
      order: index + 1,
      createdBy: admin._id,
      updatedBy: admin._id
    }, {
      subject: subject._id,
      active: true,
      published: true
    }));
    notes.push(note);
  }

  const hiddenNote = record('HiddenSharedNote', await upsertBy(SharedNote, { chapter: blockedChapter._id, title: `${QA} Hidden Note` }, {
    subject: subject._id,
    chapter: blockedChapter._id,
    title: `${QA} Hidden Note`,
    content: 'This note must not be accessible through inactive curriculum.',
    published: true,
    active: true,
    order: 1,
    createdBy: admin._id,
    updatedBy: admin._id
  }));

  const questionSpecs = [
    {
      questionType: 'MCQ',
      questionText: `${QA} MCQ prompt searchable-alpha`,
      difficulty: 'Easy',
      marks: 2,
      tags: ['phase3c', 'mcq'],
      options: ['Choice A', 'Choice B', 'Choice C'],
      correctOption: 1,
      explanation: 'Hidden MCQ explanation'
    },
    {
      questionType: 'ShortAnswer',
      questionText: `${QA} Short answer prompt searchable-beta`,
      difficulty: 'Medium',
      marks: 3,
      tags: ['phase3c', 'short'],
      modelAnswer: 'Hidden short model answer'
    },
    {
      questionType: 'LongAnswer',
      questionText: `${QA} Long answer prompt searchable-gamma`,
      difficulty: 'Hard',
      marks: 5,
      tags: ['phase3c', 'long'],
      detailedAnswer: 'Hidden detailed answer',
      keyPoints: ['Hidden point one', 'Hidden point two']
    },
    {
      questionType: 'Coding',
      questionText: `${QA} Coding prompt searchable-delta`,
      difficulty: 'Medium',
      marks: 4,
      tags: ['phase3c', 'coding'],
      programmingLanguage: 'JavaScript',
      problemStatement: 'Write a function that returns the input value.',
      starterCode: 'function echo(value) {\n  // write code here\n}',
      solutionCode: 'function echo(value) {\n  return value;\n}',
      codingExplanation: 'Hidden coding explanation',
      sampleInput: 'hello',
      sampleOutput: 'hello'
    }
  ];

  const questions = [];
  for (const [index, spec] of questionSpecs.entries()) {
    const question = record('SharedQuestion', await upsertBy(SharedQuestion, { chapter: chapterOne._id, questionText: spec.questionText }, {
      subject: subject._id,
      chapter: chapterOne._id,
      active: true,
      studentVisible: true,
      examEligible: spec.questionType === 'MCQ',
      order: index + 1,
      createdBy: admin._id,
      updatedBy: admin._id,
      ...spec
    }, {
      subject: subject._id,
      active: true,
      studentVisible: true
    }));
    questions.push(question);
  }

  const hiddenQuestion = record('HiddenSharedQuestion', await upsertBy(SharedQuestion, { chapter: blockedChapter._id, questionText: `${QA} Hidden MCQ` }, {
    subject: subject._id,
    chapter: blockedChapter._id,
    questionType: 'MCQ',
    questionText: `${QA} Hidden MCQ`,
    difficulty: 'Easy',
    marks: 1,
    tags: ['phase3c', 'hidden'],
    options: ['Hidden A', 'Hidden B'],
    correctOption: 0,
    explanation: 'Hidden explanation',
    active: true,
    studentVisible: true,
    examEligible: true
  }));

  const legacyModule = record('CourseModule', await upsertBy(CourseModule, { course: course._id, title: `${QA} Legacy Module` }, {
    course: course._id,
    title: `${QA} Legacy Module`,
    description: 'QA-only legacy module',
    order: 1,
    active: true
  }, {
    active: true
  }));

  const legacyChapter = record('Chapter', await upsertBy(Chapter, { module: legacyModule._id, title: `${QA} Legacy Chapter` }, {
    course: course._id,
    module: legacyModule._id,
    title: `${QA} Legacy Chapter`,
    description: 'QA-only legacy chapter',
    order: 1,
    active: true
  }, {
    active: true
  }));

  const legacyNote = record('Note', await upsertBy(Note, { chapter: legacyChapter._id, title: `${QA} Legacy Note` }, {
    course: course._id,
    module: legacyModule._id,
    chapter: legacyChapter._id,
    title: `${QA} Legacy Note`,
    content: 'QA-only legacy note content',
    order: 1,
    published: true
  }, {
    published: true
  }));

  const existingLegacyQuestion = await Question.findOne({ chapter: legacyChapter._id, questionText: `${QA} Legacy Exam MCQ` }).select('+correctOption +explanation');
  let legacyQuestionResult;
  if (existingLegacyQuestion) {
    existingLegacyQuestion.course = course._id;
    existingLegacyQuestion.module = legacyModule._id;
    existingLegacyQuestion.active = true;
    existingLegacyQuestion.options = ['Legacy A', 'Legacy B'];
    existingLegacyQuestion.correctOption = 0;
    existingLegacyQuestion.explanation = 'Hidden legacy explanation';
    await existingLegacyQuestion.save();
    legacyQuestionResult = { doc: existingLegacyQuestion, created: false };
  } else {
    legacyQuestionResult = {
      doc: await Question.create({
        course: course._id,
        module: legacyModule._id,
        chapter: legacyChapter._id,
        questionText: `${QA} Legacy Exam MCQ`,
        options: ['Legacy A', 'Legacy B'],
        correctOption: 0,
        explanation: 'Hidden legacy explanation',
        marks: 1,
        active: true
      }),
      created: true
    };
  }
  const legacyQuestion = record('Question', legacyQuestionResult);

  const student = record('Student', await upsertBy(Student, { phone: '9100003001' }, {
    name: `${QA} Student`,
    phone: '9100003001',
    email: 'phase3c.student@example.invalid',
    courseId: course._id,
    course: course.title,
    status: 'Active'
  }, {
    status: 'Active',
    courseId: course._id,
    course: course.title
  }));

  const noEnrollmentStudent = record('StudentNoEnrollment', await upsertBy(Student, { phone: '9100003002' }, {
    name: `${QA} No Enrollment Student`,
    phone: '9100003002',
    email: 'phase3c.noenrollment@example.invalid',
    course: 'No enrollment',
    status: 'Active'
  }, {
    status: 'Active'
  }));

  const disabledStudent = record('StudentDisabledAccount', await upsertBy(Student, { phone: '9100003003' }, {
    name: `${QA} Disabled Account Student`,
    phone: '9100003003',
    email: 'phase3c.disabled@example.invalid',
    course: 'Disabled account',
    status: 'Active'
  }, {
    status: 'Active'
  }));

  const expiredStudent = record('StudentExpiredEnrollment', await upsertBy(Student, { phone: '9100003004' }, {
    name: `${QA} Expired Enrollment Student`,
    phone: '9100003004',
    email: 'phase3c.expired@example.invalid',
    courseId: course._id,
    course: course.title,
    status: 'Active'
  }, {
    status: 'Active',
    courseId: course._id,
    course: course.title
  }));

  await ensureAccount(student, '9100003001', 'Active');
  await ensureAccount(noEnrollmentStudent, '9100003002', 'Active');
  await ensureAccount(disabledStudent, '9100003003', 'Disabled');
  await ensureAccount(expiredStudent, '9100003004', 'Active');

  record('Enrollment', await upsertBy(Enrollment, { student: student._id, course: course._id }, {
    student: student._id,
    course: course._id,
    status: 'Active',
    notesEnabled: true,
    examEnabled: true,
    grantedBy: admin._id,
    grantedAt: new Date()
  }, {
    status: 'Active',
    notesEnabled: true,
    examEnabled: true,
    accessStartDate: undefined,
    accessEndDate: undefined,
    grantedBy: admin._id
  }));

  record('ExpiredEnrollment', await upsertBy(Enrollment, { student: expiredStudent._id, course: course._id }, {
    student: expiredStudent._id,
    course: course._id,
    status: 'Active',
    notesEnabled: true,
    examEnabled: true,
    accessStartDate: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
    accessEndDate: new Date(Date.now() - 24 * 60 * 60 * 1000),
    grantedBy: admin._id,
    grantedAt: new Date()
  }, {
    status: 'Active',
    accessStartDate: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
    accessEndDate: new Date(Date.now() - 24 * 60 * 60 * 1000),
    grantedBy: admin._id
  }));

  return {
    created,
    ids: {
      courseId: course._id.toString(),
      subjectId: subject._id.toString(),
      chapterOneId: chapterOne._id.toString(),
      chapterTwoId: chapterTwo._id.toString(),
      blockedChapterId: blockedChapter._id.toString(),
      noteIds: notes.map((note) => note._id.toString()),
      hiddenNoteId: hiddenNote._id.toString(),
      questionIds: questions.map((question) => question._id.toString()),
      hiddenQuestionId: hiddenQuestion._id.toString(),
      legacyModuleId: legacyModule._id.toString(),
      legacyChapterId: legacyChapter._id.toString(),
      legacyNoteId: legacyNote._id.toString(),
      legacyQuestionId: legacyQuestion._id.toString()
    },
    credentials: {
      student: { phone: '9100003001', password: QA_PASSWORD },
      noEnrollment: { phone: '9100003002', password: QA_PASSWORD },
      disabled: { phone: '9100003003', password: QA_PASSWORD },
      expired: { phone: '9100003004', password: QA_PASSWORD }
    },
    publicCredentials: {
      student: { phone: '9100003001', password: '[QA password stored in script]' },
      noEnrollment: { phone: '9100003002', password: '[QA password stored in script]' },
      disabled: { phone: '9100003003', password: '[QA password stored in script]' },
      expired: { phone: '9100003004', password: '[QA password stored in script]' }
    }
  };
}

async function ensureAccount(student, phoneNormalized, status) {
  const existing = await StudentAccount.findOne({ student: student._id }).select('+password');
  if (existing) {
    existing.phoneNormalized = phoneNormalized;
    existing.status = status;
    existing.failedLoginAttempts = 0;
    existing.lockedUntil = null;
    existing.password = QA_PASSWORD;
    await existing.save();
    return existing;
  }
  return StudentAccount.create({
    student: student._id,
    phoneNormalized,
    password: QA_PASSWORD,
    status
  });
}

async function request(path, { token, method = 'GET', body } = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  });
  const payload = await response.json().catch(() => ({}));
  return { status: response.status, ok: response.ok, payload };
}

async function login(credentials) {
  return request('/auth/login', { method: 'POST', body: credentials });
}

function findRestrictedFields(value, path = '$', findings = []) {
  if (!value || typeof value !== 'object') return findings;
  if (Array.isArray(value)) {
    value.forEach((item, index) => findRestrictedFields(item, `${path}[${index}]`, findings));
    return findings;
  }
  for (const [key, nested] of Object.entries(value)) {
    const nextPath = `${path}.${key}`;
    if (restrictedFields.includes(key)) findings.push(nextPath);
    findRestrictedFields(nested, nextPath, findings);
  }
  return findings;
}

function assertNoLeak(label, payload) {
  const findings = findRestrictedFields(payload);
  if (findings.length) throw new Error(`${label} leaked restricted fields: ${findings.join(', ')}`);
}

function expectStatus(label, actual, expected) {
  const allowed = Array.isArray(expected) ? expected : [expected];
  if (!allowed.includes(actual)) throw new Error(`${label} expected ${allowed.join('/')} but received ${actual}`);
}

async function runApiE2e(dataset) {
  const matrix = [];
  const add = (label, result, expected) => {
    expectStatus(label, result.status, expected);
    assertNoLeak(label, result.payload);
    matrix.push({ label, status: result.status, pass: true });
    return result;
  };

  const loginResult = await login(dataset.credentials.student);
  expectStatus('QA student login', loginResult.status, 200);
  const token = loginResult.payload.token;
  if (!token) throw new Error('QA student login did not return a token');
  matrix.push({ label: 'QA student login', status: loginResult.status, pass: true });

  add('Shared Courses list', await request('/shared-curriculum/courses', { token }), 200);
  add('Course detail', await request(`/shared-curriculum/courses/${dataset.ids.courseId}`, { token }), 200);
  add('Course Subjects list', await request(`/shared-curriculum/courses/${dataset.ids.courseId}/subjects`, { token }), 200);
  add('Subject Chapters list', await request(`/shared-curriculum/courses/${dataset.ids.courseId}/subjects/${dataset.ids.subjectId}/chapters`, { token }), 200);
  add('Chapter detail', await request(`/shared-curriculum/chapters/${dataset.ids.chapterOneId}`, { token }), 200);
  add('Chapter Notes list', await request(`/shared-curriculum/chapters/${dataset.ids.chapterOneId}/notes`, { token }), 200);
  add('Note search', await request(`/shared-curriculum/chapters/${dataset.ids.chapterOneId}/notes?search=Note%201`, { token }), 200);
  add('Note pagination', await request(`/shared-curriculum/chapters/${dataset.ids.chapterOneId}/notes?page=1&limit=1`, { token }), 200);
  add('Note detail', await request(`/shared-curriculum/notes/${dataset.ids.noteIds[0]}`, { token }), 200);
  add('Practice Questions list', await request(`/shared-curriculum/chapters/${dataset.ids.chapterOneId}/questions`, { token }), 200);
  add('Question search', await request(`/shared-curriculum/chapters/${dataset.ids.chapterOneId}/questions?search=searchable-alpha`, { token }), 200);
  add('Type filter', await request(`/shared-curriculum/chapters/${dataset.ids.chapterOneId}/questions?questionType=Coding`, { token }), 200);
  add('Difficulty filter', await request(`/shared-curriculum/chapters/${dataset.ids.chapterOneId}/questions?difficulty=Hard`, { token }), 200);
  add('Tag filter', await request(`/shared-curriculum/chapters/${dataset.ids.chapterOneId}/questions?tags=phase3c,coding`, { token }), 200);
  add('Question pagination', await request(`/shared-curriculum/chapters/${dataset.ids.chapterOneId}/questions?page=1&limit=2`, { token }), 200);
  for (const questionId of dataset.ids.questionIds) {
    add(`Question detail ${questionId}`, await request(`/shared-curriculum/questions/${questionId}`, { token }), 200);
  }

  add('Invalid course id validation', await request('/shared-curriculum/courses/not-an-id', { token }), 400);
  add('Invalid chapter id validation', await request('/shared-curriculum/chapters/not-an-id', { token }), 400);
  add('Inactive curriculum direct chapter blocked', await request(`/shared-curriculum/chapters/${dataset.ids.blockedChapterId}`, { token }), 404);
  add('Inactive curriculum direct note blocked', await request(`/shared-curriculum/notes/${dataset.ids.hiddenNoteId}`, { token }), 404);
  add('Inactive curriculum direct question blocked', await request(`/shared-curriculum/questions/${dataset.ids.hiddenQuestionId}`, { token }), 404);
  add('No token rejected', await request('/shared-curriculum/courses'), 401);
  add('Invalid token rejected', await request('/shared-curriculum/courses', { token: 'invalid.token.value' }), 401);

  add('Legacy profile unchanged', await request('/profile', { token }), 200);
  add('Legacy my courses unchanged', await request('/courses', { token }), 200);
  add('Legacy modules unchanged', await request(`/courses/${dataset.ids.courseId}/modules`, { token }), 200);
  add('Legacy chapters unchanged', await request(`/courses/${dataset.ids.courseId}/modules/${dataset.ids.legacyModuleId}/chapters`, { token }), 200);
  add('Legacy notes unchanged', await request(`/courses/${dataset.ids.courseId}/modules/${dataset.ids.legacyModuleId}/chapters/${dataset.ids.legacyChapterId}/notes`, { token }), 200);
  add('Legacy note detail unchanged', await request(`/courses/${dataset.ids.courseId}/modules/${dataset.ids.legacyModuleId}/chapters/${dataset.ids.legacyChapterId}/notes/${dataset.ids.legacyNoteId}`, { token }), 200);
  const startExamResult = add('Legacy exam start unchanged', await request('/exams/start', {
    token,
    method: 'POST',
    body: {
      courseId: dataset.ids.courseId,
      moduleId: dataset.ids.legacyModuleId,
      chapterId: dataset.ids.legacyChapterId,
      questionCount: 1
    }
  }), [201, 409]);
  const attemptId = startExamResult.payload.attemptId;
  if (attemptId) {
    const attemptQuestions = add('Legacy exam questions unchanged', await request(`/exams/${attemptId}/questions`, { token }), 200);
    const firstQuestion = attemptQuestions.payload.questions?.[0];
    if (firstQuestion?.questionId) {
      add('Legacy exam submit unchanged', await request(`/exams/${attemptId}/submit`, {
        token,
        method: 'POST',
        body: { answers: [{ questionId: firstQuestion.questionId, selectedOption: 0 }] }
      }), [200, 409]);
    }
  }
  add('Legacy results unchanged', await request('/results', { token }), 200);

  const noEnrollmentLogin = await login(dataset.credentials.noEnrollment);
  expectStatus('No enrollment login', noEnrollmentLogin.status, 200);
  const noEnrollmentToken = noEnrollmentLogin.payload.token;
  add('Student without enrollment shared courses blocked', await request('/shared-curriculum/courses', { token: noEnrollmentToken }), 403);
  add('Student without enrollment direct course blocked', await request(`/shared-curriculum/courses/${dataset.ids.courseId}`, { token: noEnrollmentToken }), 403);
  add('Student without enrollment direct chapter blocked', await request(`/shared-curriculum/chapters/${dataset.ids.chapterOneId}`, { token: noEnrollmentToken }), 403);

  const disabledLogin = await login(dataset.credentials.disabled);
  expectStatus('Disabled student login rejected', disabledLogin.status, 403);
  assertNoLeak('Disabled student login rejected', disabledLogin.payload);
  matrix.push({ label: 'Disabled student login rejected', status: disabledLogin.status, pass: true });

  const expiredLogin = await login(dataset.credentials.expired);
  expectStatus('Expired enrollment login', expiredLogin.status, 200);
  add('Expired enrollment shared courses blocked', await request('/shared-curriculum/courses', { token: expiredLogin.payload.token }), 403);
  add('Expired enrollment direct course blocked', await request(`/shared-curriculum/courses/${dataset.ids.courseId}`, { token: expiredLogin.payload.token }), 403);

  return matrix;
}

async function main() {
  const command = process.argv[2] || 'e2e';
  if (command === 'cleanup-preview') {
    await runCleanupPreview();
    return;
  }
  if (command === 'cleanup') {
    await runCleanup();
    return;
  }

  const dataset = await setupQaDataset();

  if (command === 'setup') {
    console.log(JSON.stringify({ ok: true, mode: 'setup', dataset: sanitizeDataset(dataset) }, null, 2));
    return;
  }

  const matrix = await runApiE2e(dataset);
  console.log(JSON.stringify({ ok: true, mode: 'e2e', apiBaseUrl: API_BASE_URL, dataset: sanitizeDataset(dataset), matrix }, null, 2));
}

function sanitizeDataset(dataset) {
  const { credentials, ...safeDataset } = dataset;
  return safeDataset;
}

main()
  .catch((error) => {
    console.error(JSON.stringify({ ok: false, message: error.message }, null, 2));
    process.exitCode = 1;
  })
  .finally(async () => {
    if (mongoose.connection.readyState) await mongoose.disconnect();
  });
