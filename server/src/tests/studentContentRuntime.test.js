import 'express-async-errors';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import express from 'express';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import authRoutes from '../routes/authRoutes.js';
import learningAdminRoutes from '../routes/learningAdminRoutes.js';
import studentPortalRoutes from '../routes/studentPortalRoutes.js';
import leadRoutes from '../routes/leadRoutes.js';
import courseRoutes from '../routes/courseRoutes.js';
import { Chapter } from '../models/Chapter.js';
import { Course } from '../models/Course.js';
import { CourseCurriculum } from '../models/CourseCurriculum.js';
import { CourseModule } from '../models/CourseModule.js';
import { Enrollment } from '../models/Enrollment.js';
import { ExamChapterMapping } from '../models/ExamChapterMapping.js';
import { ExamAttempt } from '../models/ExamAttempt.js';
import { LearningChapter } from '../models/LearningChapter.js';
import { LearningSubject } from '../models/LearningSubject.js';
import { NoteAssignment } from '../models/NoteAssignment.js';
import { Question } from '../models/Question.js';
import { QuestionAssignment } from '../models/QuestionAssignment.js';
import { Result } from '../models/Result.js';
import { SharedNote } from '../models/SharedNote.js';
import { SharedQuestion } from '../models/SharedQuestion.js';
import { Student } from '../models/Student.js';
import { StudentAccount } from '../models/StudentAccount.js';
import { User } from '../models/User.js';

const DB_NAME = 'ds_ai_content_assignment_test';
const CERTIFICATE_ID = new mongoose.Types.ObjectId('6a52636e9b638bea8bf9bc98');
const CLEANUP_SUBJECT_ID = new mongoose.Types.ObjectId('6a69d2e3754768feddae7b9d');
const passed = [];
const test = async (name, fn) => {
  await fn();
  passed.push(name);
  console.log(`PASS ${passed.length}: ${name}`);
};
const auth = (token) => ({ Authorization: `Bearer ${token}` });

function makeApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/auth', authRoutes);
  app.use('/api/v1/admin/learning', learningAdminRoutes);
  app.use('/api/v1/student', studentPortalRoutes);
  app.use('/api/leads', leadRoutes);
  app.use('/api/courses', courseRoutes);
  app.use((error, req, res, next) => res.status(error.status || 500).json({ message: error.message }));
  return app;
}

function studentToken(account, student) {
  return jwt.sign({ sub: account._id, studentId: student._id, tokenType: 'student', role: 'student' }, process.env.JWT_SECRET);
}

async function fixture() {
  const admin = await User.create({ name: 'Runtime Admin', email: 'runtime@example.invalid', password: 'Runtime123!' });
  const [certificate, diploma] = await Course.create([
    { _id: CERTIFICATE_ID, title: 'Certificate in Java', duration: '6 months', fee: 1000, slug: 'runtime-certificate-java' },
    { title: 'Diploma in Java', duration: '12 months', fee: 2000, slug: 'runtime-diploma-java' }
  ]);
  const subject = await LearningSubject.create({ _id: CLEANUP_SUBJECT_ID, title: 'Java Programming', slug: 'runtime-shared-java' });
  const [chapter, noExamChapter, unassignedChapter] = await LearningChapter.create([
    { subject, title: 'Java Introduction', slug: 'runtime-java-introduction' },
    { subject, title: 'Practice Only', slug: 'runtime-practice-only' },
    { subject, title: 'Not In Curriculum', slug: 'runtime-not-in-curriculum' }
  ]);
  await CourseCurriculum.create([
    { course: certificate, subject, chapter, assignedBy: admin },
    { course: certificate, subject, chapter: noExamChapter, assignedBy: admin },
    { course: diploma, subject, chapter, assignedBy: admin }
  ]);
  const students = await Student.create([
    { name: 'Student A', phone: '9000000001', email: 'a@example.invalid', course: certificate.title },
    { name: 'Student B', phone: '9000000002', email: 'b@example.invalid', course: diploma.title },
    { name: 'Expired Student', phone: '9000000003', email: 'expired@example.invalid', course: certificate.title },
    { name: 'No Enrollment', phone: '9000000004', email: 'none@example.invalid', course: certificate.title },
    { name: 'Inactive Account', phone: '9000000005', email: 'inactive@example.invalid', course: certificate.title }
  ]);
  const accounts = [];
  for (let i = 0; i < students.length; i += 1) {
    accounts.push(await StudentAccount.create({
      student: students[i], phoneNormalized: `900000000${i + 1}`, password: 'Student123!',
      status: i === 4 ? 'Disabled' : 'Active'
    }));
  }
  const now = Date.now();
  const [enrollmentA, enrollmentB] = await Enrollment.create([
    { student: students[0], course: certificate, status: 'Active', grantedBy: admin, accessStartDate: new Date(now - 86400000), accessEndDate: new Date(now + 86400000) },
    { student: students[1], course: diploma, status: 'Active', grantedBy: admin },
    { student: students[2], course: certificate, status: 'Active', grantedBy: admin, accessEndDate: new Date(now - 86400000) },
    { student: students[4], course: certificate, status: 'Active', grantedBy: admin }
  ]);
  const questions = await SharedQuestion.create([
    { questionType: 'MCQ', questionText: 'Shared original question', options: ['JVM', 'JDK'], correctOption: 0, explanation: 'Hidden', examEligible: true },
    { questionType: 'MCQ', questionText: 'Certificate only question', options: ['A', 'B'], correctOption: 0 },
    { questionType: 'MCQ', questionText: 'Diploma only question', options: ['A', 'B'], correctOption: 1 },
    { questionType: 'MCQ', questionText: 'Inactive question', options: ['A', 'B'], correctOption: 0, active: false }
  ]);
  const notes = await SharedNote.create([
    { title: 'Shared note original', summary: 'Shared', content: 'Shared content', published: true },
    { title: 'Certificate note', content: 'Certificate content', published: true },
    { title: 'Unpublished note', content: 'Hidden content', published: false }
  ]);
  await QuestionAssignment.create([
    { question: questions[0], course: certificate, subject, chapter, assignedBy: admin },
    { question: questions[0], course: diploma, subject, chapter, assignedBy: admin },
    { question: questions[1], course: certificate, subject, chapter, assignedBy: admin },
    { question: questions[2], course: diploma, subject, chapter, assignedBy: admin },
    { question: questions[3], course: certificate, subject, chapter, assignedBy: admin }
  ]);
  await NoteAssignment.create([
    { note: notes[0], course: certificate, subject, chapter, assignedBy: admin },
    { note: notes[0], course: diploma, subject, chapter, assignedBy: admin },
    { note: notes[1], course: certificate, subject, chapter, assignedBy: admin },
    { note: notes[2], course: certificate, subject, chapter, assignedBy: admin }
  ]);
  const [legacyModule, alternateLegacyModule, emptyLegacyModule] = await CourseModule.create([
    { course: certificate, title: 'Runtime Legacy Module' },
    { course: certificate, title: 'Alternate Legacy Module' },
    { course: certificate, title: 'Empty Legacy Module' }
  ]);
  const [legacyChapter, alternateLegacyChapter, emptyLegacyChapter] = await Chapter.create([
    { course: certificate, module: legacyModule, title: 'Runtime Legacy Chapter' },
    { course: certificate, module: alternateLegacyModule, title: 'Alternate Legacy Chapter' },
    { course: certificate, module: emptyLegacyModule, title: 'Empty Legacy Chapter' }
  ]);
  const legacyQuestion = await Question.create({ course: certificate, module: legacyModule, chapter: legacyChapter, questionText: 'Legacy exam question', options: ['Correct', 'Wrong'], correctOption: 0 });
  const alternateLegacyQuestion = await Question.create({ course: certificate, module: alternateLegacyModule, chapter: alternateLegacyChapter, questionText: 'Alternate legacy exam question', options: ['Correct', 'Wrong'], correctOption: 0 });
  return {
    admin, certificate, diploma, subject, chapter, noExamChapter, unassignedChapter, students, accounts, enrollmentA, enrollmentB,
    questions, notes, legacyModule, legacyChapter, legacyQuestion, alternateLegacyModule, alternateLegacyChapter,
    alternateLegacyQuestion, emptyLegacyModule, emptyLegacyChapter
  };
}

function locationPath(course, subject, chapter) {
  return `/api/v1/student/learning/courses/${course._id}/subjects/${subject._id}/chapters/${chapter._id}`;
}

async function run() {
  assert(process.env.MONGO_URI_TEST, 'MONGO_URI_TEST must be explicitly provided');
  assert(process.env.MONGO_URI_TEST.includes(`/${DB_NAME}`), `MONGO_URI_TEST must target ${DB_NAME}`);
  assert.notEqual(process.env.MONGO_URI_TEST, process.env.MONGO_URI, 'Test URI cannot be the normal database URI');
  process.env.JWT_SECRET = 'runtime-test-secret';

  const reuseLocal = process.env.MONGO_TEST_REUSE === '1';
  const mongod = reuseLocal ? null : await MongoMemoryServer.create({ instance: { dbName: DB_NAME, port: 27017 } });
  const actualUri = reuseLocal ? process.env.MONGO_URI_TEST : mongod.getUri(DB_NAME);
  assert.equal(new URL(actualUri).pathname.slice(1), DB_NAME);
  process.env.MONGO_URI_TEST = actualUri;
  await mongoose.connect(actualUri);
  await mongoose.connection.dropDatabase();
  await Promise.all(Object.values(mongoose.models).map((model) => model.createIndexes()));
  const fx = await fixture();
  const app = makeApp();
  const tokens = fx.accounts.map((account, index) => studentToken(account, fx.students[index]));
  const adminLogin = await request(app).post('/api/auth/login').send({ email: 'runtime@example.invalid', password: 'Runtime123!' }).expect(200);
  const adminToken = adminLogin.body.token;
  const certPath = locationPath(fx.certificate, fx.subject, fx.chapter);
  const diplomaPath = locationPath(fx.diploma, fx.subject, fx.chapter);

  await test('Admin Exam Mapping API validates locations, questions, and one-to-one uniqueness', async () => {
    const endpoint = '/api/v1/admin/learning/exam-mappings';
    const validPayload = {
      courseId: fx.certificate._id,
      subjectId: fx.subject._id,
      learningChapterId: fx.chapter._id,
      moduleId: fx.legacyModule._id,
      legacyChapterId: fx.legacyChapter._id,
      active: true
    };
    const created = await request(app).post(endpoint).set(auth(adminToken)).send(validPayload).expect(201);
    fx.examMappingId = created.body.mapping.id;
    assert.equal(created.body.mapping.activeQuestionCount, 1);
    assert.equal(created.body.mapping.examAvailable, true);
    await request(app).post(endpoint).set(auth(adminToken)).send({
      ...validPayload, learningChapterId: fx.unassignedChapter._id
    }).expect(400);
    await request(app).post(endpoint).set(auth(adminToken)).send({
      ...validPayload, moduleId: fx.alternateLegacyModule._id
    }).expect(400);
    await request(app).post(endpoint).set(auth(adminToken)).send({
      ...validPayload, learningChapterId: fx.noExamChapter._id,
      moduleId: fx.emptyLegacyModule._id, legacyChapterId: fx.emptyLegacyChapter._id
    }).expect(400);
    await request(app).post(endpoint).set(auth(adminToken)).send({
      ...validPayload, moduleId: fx.alternateLegacyModule._id, legacyChapterId: fx.alternateLegacyChapter._id
    }).expect(409);
    await request(app).post(endpoint).set(auth(adminToken)).send({
      ...validPayload, learningChapterId: fx.noExamChapter._id
    }).expect(409);
    const listed = await request(app).get(`${endpoint}?search=Runtime&courseId=${fx.certificate._id}`).set(auth(adminToken)).expect(200);
    assert.equal(listed.body.mappings.length, 1);
    await request(app).get(`${endpoint}/options/courses/${fx.certificate._id}/modules`).set(auth(adminToken)).expect(200);
    await request(app).get(`${endpoint}/options/courses/${fx.certificate._id}/modules/${fx.legacyModule._id}/chapters`).set(auth(adminToken)).expect(200);
    const count = await request(app).get(`${endpoint}/options/courses/${fx.certificate._id}/modules/${fx.legacyModule._id}/chapters/${fx.legacyChapter._id}/question-count`).set(auth(adminToken)).expect(200);
    assert.equal(count.body.activeQuestionCount, 1);
  });

  await test('Student A has Certificate access only', async () => {
    await request(app).get(`${certPath}/content`).set(auth(tokens[0])).expect(200);
    await request(app).get(`${diplomaPath}/content`).set(auth(tokens[0])).expect(403);
  });
  await test('Student B has Diploma access only', async () => {
    await request(app).get(`${diplomaPath}/content`).set(auth(tokens[1])).expect(200);
    await request(app).get(`${certPath}/content`).set(auth(tokens[1])).expect(403);
  });
  await test('Shared Question is visible through both authorized exact locations without answers', async () => {
    const a = await request(app).get(`${certPath}/questions/${fx.questions[0]._id}`).set(auth(tokens[0])).expect(200);
    const b = await request(app).get(`${diplomaPath}/questions/${fx.questions[0]._id}`).set(auth(tokens[1])).expect(200);
    for (const body of [a.body.question, b.body.question]) {
      assert.equal(body.questionText, 'Shared original question');
      for (const hidden of ['correctOption', 'explanation', 'modelAnswer', 'detailedAnswer', 'solutionCode']) assert(!(hidden in body));
    }
  });
  await test('Certificate-only and Diploma-only cross-course requests return 403', async () => {
    await request(app).get(`${diplomaPath}/questions/${fx.questions[1]._id}`).set(auth(tokens[1])).expect(403);
    await request(app).get(`${certPath}/questions/${fx.questions[2]._id}`).set(auth(tokens[0])).expect(403);
  });
  await test('Legacy chapter-only content endpoints cannot bypass exact assignments', async () => {
    await request(app).get(`/api/v1/student/shared-curriculum/chapters/${fx.chapter._id}/notes`).set(auth(tokens[1])).expect(410);
    await request(app).get(`/api/v1/student/shared-curriculum/notes/${fx.notes[1]._id}`).set(auth(tokens[1])).expect(410);
    await request(app).get(`/api/v1/student/shared-curriculum/chapters/${fx.chapter._id}/questions`).set(auth(tokens[1])).expect(410);
    await request(app).get(`/api/v1/student/shared-curriculum/questions/${fx.questions[1]._id}`).set(auth(tokens[1])).expect(410);
    await request(app).get(`${diplomaPath}/notes/${fx.notes[1]._id}`).set(auth(tokens[1])).expect(403);
    await request(app).get(`${diplomaPath}/questions/${fx.questions[1]._id}`).set(auth(tokens[1])).expect(403);
  });
  await test('Legacy Module learning APIs are authenticated 410 responses and deliver no content', async () => {
    const base = `/api/v1/student/courses/${fx.certificate._id}/modules/${fx.legacyModule._id}/chapters/${fx.legacyChapter._id}/notes`;
    const list = await request(app).get(base).set(auth(tokens[0])).expect(410);
    const detail = await request(app).get(`${base}/${new mongoose.Types.ObjectId()}`).set(auth(tokens[0])).expect(410);
    assert.match(list.body.message, /deprecated/i);
    assert.match(detail.body.message, /deprecated/i);
    for (const body of [list.body, detail.body]) {
      assert(!('notes' in body));
      assert(!('note' in body));
    }
    await request(app).get(`/api/v1/student/courses/${fx.certificate._id}/modules`).expect(401);
  });
  await test('Canonical chapter exposes Exam only for an eligible validated mapping', async () => {
    const eligible = await request(app).get(`${certPath}/content`).set(auth(tokens[0])).expect(200);
    assert.deepEqual(eligible.body.exam, { available: true, label: 'Start Exam' });
    const noMappingPath = locationPath(fx.certificate, fx.subject, fx.noExamChapter);
    const ineligible = await request(app).get(`${noMappingPath}/content`).set(auth(tokens[0])).expect(200);
    assert.equal(ineligible.body.exam, null);
    await Enrollment.updateOne({ _id: fx.enrollmentA._id }, { $set: { examEnabled: false } });
    const disabled = await request(app).get(`${certPath}/content`).set(auth(tokens[0])).expect(200);
    assert.equal(disabled.body.exam, null);
    await Enrollment.updateOne({ _id: fx.enrollmentA._id }, { $set: { examEnabled: true } });
    await request(app).delete(`/api/v1/admin/learning/exam-mappings/${fx.examMappingId}`).set(auth(adminToken)).expect(200);
    const deactivated = await request(app).get(`${certPath}/content`).set(auth(tokens[0])).expect(200);
    assert.equal(deactivated.body.exam, null);
    await request(app).patch(`/api/v1/admin/learning/exam-mappings/${fx.examMappingId}`).set(auth(adminToken)).send({ active: true }).expect(200);
  });
  await test('No enrollment and expired enrollment return 403', async () => {
    await request(app).get(`${certPath}/content`).set(auth(tokens[3])).expect(403);
    await request(app).get(`${certPath}/content`).set(auth(tokens[2])).expect(403);
  });
  await test('Inactive StudentAccount returns 403', async () => {
    await request(app).get(`${certPath}/content`).set(auth(tokens[4])).expect(403);
  });
  await test('Chapter outside CourseCurriculum returns 403', async () => {
    const path = locationPath(fx.certificate, fx.subject, fx.unassignedChapter);
    await request(app).get(`${path}/content`).set(auth(tokens[0])).expect(403);
  });
  await test('Missing assignments, unpublished note, and inactive question return 403', async () => {
    await request(app).get(`${diplomaPath}/questions/${fx.questions[1]._id}`).set(auth(tokens[1])).expect(403);
    await request(app).get(`${diplomaPath}/notes/${fx.notes[1]._id}`).set(auth(tokens[1])).expect(403);
    await request(app).get(`${certPath}/notes/${fx.notes[2]._id}`).set(auth(tokens[0])).expect(403);
    await request(app).get(`${certPath}/questions/${fx.questions[3]._id}`).set(auth(tokens[0])).expect(403);
  });
  await test('Duplicate assignment APIs safely skip and database unique indexes reject duplicates', async () => {
    const q = await request(app).post(`/api/v1/admin/learning/content-bank/questions/${fx.questions[0]._id}/assignments`).set(auth(adminToken)).send({ assignments: [{ course: fx.certificate._id, subject: fx.subject._id, chapter: fx.chapter._id }] }).expect(201);
    assert.equal(q.body.summary.duplicatesSkipped, 1);
    const n = await request(app).post(`/api/v1/admin/learning/content-bank/notes/${fx.notes[0]._id}/assignments`).set(auth(adminToken)).send({ assignments: [{ course: fx.certificate._id, subject: fx.subject._id, chapter: fx.chapter._id }] }).expect(201);
    assert.equal(n.body.summary.duplicatesSkipped, 1);
    await assert.rejects(QuestionAssignment.create({ question: fx.questions[0], course: fx.certificate, subject: fx.subject, chapter: fx.chapter }), (error) => error.code === 11000);
    await assert.rejects(NoteAssignment.create({ note: fx.notes[0], course: fx.certificate, subject: fx.subject, chapter: fx.chapter }), (error) => error.code === 11000);
  });
  await test('Removing one assignment preserves central content and other location', async () => {
    const link = await QuestionAssignment.findOne({ question: fx.questions[0], course: fx.certificate });
    await request(app).delete(`/api/v1/admin/learning/content-bank/question-assignments/${link._id}`).set(auth(adminToken)).expect(200);
    assert(await SharedQuestion.exists({ _id: fx.questions[0]._id }));
    await request(app).get(`${certPath}/questions/${fx.questions[0]._id}`).set(auth(tokens[0])).expect(403);
    await request(app).get(`${diplomaPath}/questions/${fx.questions[0]._id}`).set(auth(tokens[1])).expect(200);
    await request(app).patch(`/api/v1/admin/learning/content-bank/question-assignments/${link._id}`).set(auth(adminToken)).send({ active: true }).expect(200);
  });
  await test('Central Question and Note edits propagate to all locations', async () => {
    const questionDetail = await request(app).get(`/api/v1/admin/learning/content-bank/questions/${fx.questions[0]._id}`).set(auth(adminToken)).expect(200);
    assert.equal(questionDetail.body.question.correctOption, 0);
    await request(app).patch(`/api/v1/admin/learning/content-bank/questions/${fx.questions[0]._id}`).set(auth(adminToken)).send({
      questionType: 'MCQ', questionText: 'Shared edited question', options: ['JVM', 'JDK'], correctOption: 0, difficulty: 'Medium', examEligible: true, active: true, studentVisible: true
    }).expect(200);
    for (const [path, token] of [[certPath, tokens[0]], [diplomaPath, tokens[1]]]) {
      const response = await request(app).get(`${path}/questions/${fx.questions[0]._id}`).set(auth(token)).expect(200);
      assert.equal(response.body.question.questionText, 'Shared edited question');
    }
    const noteDetail = await request(app).get(`/api/v1/admin/learning/content-bank/notes/${fx.notes[0]._id}`).set(auth(adminToken)).expect(200);
    assert.equal(noteDetail.body.note.content, 'Shared content');
    await request(app).patch(`/api/v1/admin/learning/content-bank/notes/${fx.notes[0]._id}`).set(auth(adminToken)).send({ title: 'Shared note edited', summary: 'Edited', content: 'Edited content', published: true, active: true }).expect(200);
    for (const [path, token] of [[certPath, tokens[0]], [diplomaPath, tokens[1]]]) {
      const response = await request(app).get(`${path}/notes/${fx.notes[0]._id}`).set(auth(token)).expect(200);
      assert.equal(response.body.note.title, 'Shared note edited');
    }
  });
  await test('Central filters, sorting, escaped Note search, and Coding round trip pass', async () => {
    const visible = await request(app).get('/api/v1/admin/learning/content-bank/questions?studentVisible=true&examEligible=true&sortBy=order&sortOrder=asc').set(auth(adminToken)).expect(200);
    assert(visible.body.questions.every((item) => item.studentVisible === true && item.examEligible === true));
    const escaped = await request(app).get('/api/v1/admin/learning/content-bank/notes?search=%5B%28').set(auth(adminToken)).expect(200);
    assert(Array.isArray(escaped.body.notes));
    const coding = await request(app).post('/api/v1/admin/learning/content-bank/questions').set(auth(adminToken)).send({
      questionType: 'Coding', questionText: 'Build an adder', title: 'Adder', programmingLanguage: 'Java',
      problemStatement: 'Add two integers', inputDescription: 'Two integers', outputDescription: 'Their sum',
      examples: '1 2 -> 3', constraints: '-100 <= n <= 100', solutionCode: 'return a + b;',
      codingExplanation: 'Add the values', difficulty: 'Easy',
      assignments: [{ course: fx.certificate._id, subject: fx.subject._id, chapter: fx.chapter._id }]
    }).expect(201);
    const detail = await request(app).get(`/api/v1/admin/learning/content-bank/questions/${coding.body.question._id}`).set(auth(adminToken)).expect(200);
    for (const [field, value] of Object.entries({ title: 'Adder', inputDescription: 'Two integers', outputDescription: 'Their sum', examples: '1 2 -> 3', constraints: '-100 <= n <= 100' })) {
      assert.equal(detail.body.question[field], value);
    }
    const student = await request(app).get(`${certPath}/questions/${coding.body.question._id}`).set(auth(tokens[0])).expect(200);
    assert.equal(student.body.question.inputDescription, 'Two integers');
    assert(!('solutionCode' in student.body.question));
  });
  await test('Curriculum options endpoint returns more than 100 active locations', async () => {
    const bulkChapters = await LearningChapter.insertMany(Array.from({ length: 105 }, (_, index) => ({
      subject: fx.subject._id, title: `Bulk Chapter ${index + 1}`, slug: `runtime-bulk-chapter-${index + 1}`
    })));
    await CourseCurriculum.insertMany(bulkChapters.map((chapter, index) => ({
      course: fx.diploma._id, subject: fx.subject._id, chapter: chapter._id, assignedBy: fx.admin._id, chapterOrder: index + 10
    })));
    const response = await request(app).get(`/api/v1/admin/learning/content-bank/courses/${fx.diploma._id}/curriculum-options`).set(auth(adminToken)).expect(200);
    assert(response.body.total > 100);
    assert.equal(response.body.options.length, response.body.total);
  });
  await test('Standalone MongoDB transaction fallback creates central content once', async () => {
    const response = await request(app).post('/api/v1/admin/learning/content-bank/questions').set(auth(adminToken)).send({
      questionType: 'ShortAnswer', questionText: 'Fallback question', modelAnswer: 'Fallback answer', difficulty: 'Easy',
      assignments: [{ course: fx.certificate._id, subject: fx.subject._id, chapter: fx.chapter._id }]
    }).expect(201);
    assert.equal(response.body.summary.questionCreated, 1);
    assert.equal(await SharedQuestion.countDocuments({ questionText: 'Fallback question' }), 1);
  });
  await test('Direct exam start revalidates the live canonical CourseCurriculum hierarchy', async () => {
    const startPayload = {
      courseId: fx.certificate._id,
      subjectId: fx.subject._id,
      chapterId: fx.chapter._id,
      questionCount: 1
    };
    const curriculum = await CourseCurriculum.findOne({
      course: fx.certificate,
      subject: fx.subject,
      chapter: fx.chapter
    });

    await CourseCurriculum.updateOne({ _id: curriculum._id }, { $set: { active: false } });
    await request(app).post('/api/v1/student/exams/start').set(auth(tokens[0])).send(startPayload).expect(404);
    await request(app).get(`${certPath}/content`).set(auth(tokens[0])).expect(403);
    await CourseCurriculum.updateOne({ _id: curriculum._id }, { $set: { active: true } });

    await LearningSubject.updateOne({ _id: fx.subject._id }, { $set: { active: false } });
    await request(app).post('/api/v1/student/exams/start').set(auth(tokens[0])).send(startPayload).expect(404);
    await LearningSubject.updateOne({ _id: fx.subject._id }, { $set: { active: true } });

    await LearningChapter.updateOne({ _id: fx.chapter._id }, { $set: { active: false } });
    await request(app).post('/api/v1/student/exams/start').set(auth(tokens[0])).send(startPayload).expect(404);
    await LearningChapter.updateOne({ _id: fx.chapter._id }, { $set: { active: true } });

    const otherSubject = await LearningSubject.create({ title: 'Runtime Other Subject', slug: 'runtime-other-subject' });
    await LearningChapter.updateOne({ _id: fx.chapter._id }, { $set: { subject: otherSubject._id } });
    await request(app).post('/api/v1/student/exams/start').set(auth(tokens[0])).send(startPayload).expect(404);
    await LearningChapter.updateOne({ _id: fx.chapter._id }, { $set: { subject: fx.subject._id } });
  });
  await test('Canonical attempt persists context, resumes after mapping deactivation, submits, and creates Result', async () => {
    const start = await request(app).post('/api/v1/student/exams/start').set(auth(tokens[0])).send({
      courseId: fx.certificate._id, subjectId: fx.subject._id, chapterId: fx.chapter._id, questionCount: 1
    }).expect(201);
    assert.equal(start.body.questions.length, 1);
    // the portal corrects a wrong device clock with these two values
    assert.ok(Math.abs(Date.parse(start.body.serverTime) - Date.now()) < 5000);
    assert.equal(start.body.passMarkPercent, 40);
    assert.equal(String(start.body.subject.id), String(fx.subject._id));
    assert.equal(String(start.body.learningChapter.id), String(fx.chapter._id));
    const stored = await ExamAttempt.findById(start.body.attemptId);
    assert.equal(String(stored.canonicalSubject), String(fx.subject._id));
    assert.equal(String(stored.canonicalChapter), String(fx.chapter._id));
    const curriculum = await CourseCurriculum.findOne({ course: fx.certificate, subject: fx.subject, chapter: fx.chapter });
    await CourseCurriculum.updateOne({ _id: curriculum._id }, { $set: { active: false } });
    await request(app).delete(`/api/v1/admin/learning/exam-mappings/${fx.examMappingId}`).set(auth(adminToken)).expect(200);
    const resumed = await request(app).get(`/api/v1/student/exams/${start.body.attemptId}/questions`).set(auth(tokens[0])).expect(200);
    assert.equal(resumed.body.questions.length, 1);
    assert.ok(resumed.body.serverTime && resumed.body.expiresAt);
    assert.equal(String(resumed.body.subject.id), String(fx.subject._id));
    assert.equal(String(resumed.body.learningChapter.id), String(fx.chapter._id));
    const submit = await request(app).post(`/api/v1/student/exams/${start.body.attemptId}/submit`).set(auth(tokens[0])).send({
      answers: [{ questionId: start.body.questions[0].questionId, selectedOption: 0 }]
    }).expect(200);
    assert.equal(submit.body.result.status, 'Passed');
    assert.equal(await Result.countDocuments({ student: fx.students[0] }), 1);
    await CourseCurriculum.updateOne({ _id: curriculum._id }, { $set: { active: true } });
    await request(app).patch(`/api/v1/admin/learning/exam-mappings/${fx.examMappingId}`).set(auth(adminToken)).send({ active: true }).expect(200);
  });
  await test('Older attempt without canonical fields resumes only through one unambiguous active mapping', async () => {
    const startedAt = new Date();
    const legacyAttempt = await ExamAttempt.create({
      student: fx.students[0],
      enrollment: fx.enrollmentA,
      course: fx.certificate,
      module: fx.legacyModule,
      chapter: fx.legacyChapter,
      questionIds: [fx.legacyQuestion._id],
      answerSnapshot: [{ questionId: fx.legacyQuestion._id, correctOption: 0, marks: 1 }],
      presentationSnapshot: [{ questionId: fx.legacyQuestion._id, questionText: fx.legacyQuestion.questionText, options: fx.legacyQuestion.options, marks: 1 }],
      status: 'InProgress',
      startedAt,
      expiresAt: new Date(startedAt.getTime() + 10 * 60 * 1000),
      totalMarks: 1
    });
    assert.equal(legacyAttempt.canonicalSubject, undefined);
    const resumed = await request(app).get(`/api/v1/student/exams/${legacyAttempt._id}/questions`).set(auth(tokens[0])).expect(200);
    assert.equal(String(resumed.body.subject.id), String(fx.subject._id));
    assert.equal(String(resumed.body.learningChapter.id), String(fx.chapter._id));
  });
  await test('Existing authentication and unrelated CRM route smoke tests pass', async () => {
    const courses = await request(app).get('/api/courses').set(auth(adminToken)).expect(200);
    assert(Array.isArray(courses.body));
    await request(app).get('/api/courses').expect(401);
    const lead = await request(app).post('/api/leads').set(auth(adminToken)).send({
      name: 'Runtime Lead', phone: '9888888888', interestedCourse: 'Certificate in Java'
    }).expect(201);
    const leads = await request(app).get('/api/leads').set(auth(adminToken)).expect(200);
    assert(leads.body.some((item) => item._id === lead.body._id));
  });

  // Migration CLI validation on the same disposable standalone database.
  const migrationSubject = await LearningSubject.create({ title: 'Migration Subject', slug: 'runtime-migration-subject' });
  const migrationChapter = await LearningChapter.create({ subject: migrationSubject, title: 'Migration Chapter', slug: 'runtime-migration-chapter' });
  await CourseCurriculum.create({ course: fx.diploma, subject: migrationSubject, chapter: migrationChapter, assignedBy: fx.admin });
  const legacyQuestion = await SharedQuestion.create({ subject: migrationSubject, chapter: migrationChapter, questionType: 'ShortAnswer', questionText: 'Legacy migration question', modelAnswer: 'Answer' });
  const legacyNote = await SharedNote.create({ subject: migrationSubject, chapter: migrationChapter, title: 'Legacy migration note', content: 'Content', published: true });
  await SharedQuestion.create({ subject: migrationSubject, chapter: new mongoose.Types.ObjectId(), questionType: 'ShortAnswer', questionText: 'Invalid reference question', modelAnswer: 'Answer' });
  const orphanChapter = await LearningChapter.create({ subject: migrationSubject, title: 'Orphan Chapter', slug: 'runtime-orphan-chapter' });
  await SharedNote.create({ subject: migrationSubject, chapter: orphanChapter, title: 'Unassigned legacy note', content: 'Content' });
  const childEnv = { ...process.env, MONGO_URI_TEST: actualUri, MONGO_URI: 'mongodb+srv://forbidden.example.invalid/production' };
  const runScript = (script, args = []) => execFileSync(process.execPath, [script, '--test', ...args], { cwd: process.cwd(), env: childEnv, encoding: 'utf8' });
  const parseReport = (output) => JSON.parse(output.slice(output.indexOf('{')));
  await test('Exam mapping setup report is dry-run, complete, and never guesses connections', async () => {
    const before = await ExamChapterMapping.countDocuments();
    const report = parseReport(runScript('src/scripts/reportExamMappingSetup.js'));
    assert.equal(report.mode, 'dry-run');
    assert.equal(report.writesPerformed, 0);
    assert(report.warning.includes('No mappings are inferred or created'));
    assert(report.legacyLocations.some((row) => row.activeQuestionCount > 0));
    assert(report.canonicalLocations.length > 0);
    assert(Array.isArray(report.unmappedLegacyLocations));
    assert(Array.isArray(report.unmappedCanonicalLocations));
    assert.equal(await ExamChapterMapping.countDocuments(), before);
  });
  await test('Migration dry-run, apply, idempotency, invalid, and unassigned reports pass', async () => {
    const before = await Promise.all([QuestionAssignment.countDocuments({ question: legacyQuestion }), NoteAssignment.countDocuments({ note: legacyNote })]);
    const dry = parseReport(runScript('src/scripts/migrateLegacySharedContentAssignments.js'));
    assert.deepEqual(await Promise.all([QuestionAssignment.countDocuments({ question: legacyQuestion }), NoteAssignment.countDocuments({ note: legacyNote })]), before);
    assert(dry.reports[0].invalidReferences.length >= 1);
    assert(dry.reports[1].unassignedLegacyRecords.length >= 1);
    const applied = parseReport(runScript('src/scripts/migrateLegacySharedContentAssignments.js', ['--apply']));
    assert.equal(applied.collections.QuestionAssignment >= 1, true);
    assert.equal(applied.collections.NoteAssignment >= 1, true);
    const rerun = parseReport(runScript('src/scripts/migrateLegacySharedContentAssignments.js', ['--apply']));
    assert.equal(rerun.collections.QuestionAssignment, 0);
    assert.equal(rerun.collections.NoteAssignment, 0);
  });
  await test('Cleanup dry-run, explicit apply, protection, and non-local refusal pass', async () => {
    const unrelated = await LearningSubject.create({ title: 'Protected Unrelated', slug: 'runtime-protected-unrelated' });
    const manualCreatedAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const manualChapter = await LearningChapter.create({ subject: fx.subject, title: 'Manual Protected Chapter', slug: 'runtime-manual-protected', createdAt: manualCreatedAt, updatedAt: manualCreatedAt });
    const manualNote = await SharedNote.create({ subject: fx.subject, chapter: manualChapter, title: 'Manual Protected Note', content: 'Manual', createdAt: manualCreatedAt, updatedAt: manualCreatedAt });
    const dry = parseReport(runScript('src/scripts/cleanupPreviousJavaSeed.js'));
    assert.equal(dry.mode, 'dry-run');
    assert.equal(dry.protected.courseWillNeverBeDeleted, true);
    assert(dry.warning.includes('manually created'));
    assert(dry.protectedManualRecords.LearningChapter.some((id) => String(id) === String(manualChapter._id)));
    assert(await Course.exists({ _id: CERTIFICATE_ID }));
    assert(await LearningSubject.exists({ _id: CLEANUP_SUBJECT_ID }));
    assert(await LearningSubject.exists({ _id: unrelated._id }));
    const blocked = execFileSync(process.execPath, ['src/scripts/cleanupPreviousJavaSeed.js', '--test'], {
      cwd: process.cwd(), env: { ...childEnv, MONGO_URI_TEST: 'mongodb+srv://example.invalid/ds_ai_content_assignment_test' },
      encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe']
    });
    assert.fail(`Non-local cleanup unexpectedly ran: ${blocked}`);
  }).catch((error) => {
    // execFileSync must fail for the non-local host; validate its error text.
    assert(error.stderr?.includes('BLOCKED: cleanup is restricted to a local MongoDB URI'));
    passed.push('Cleanup dry-run, explicit apply, protection, and non-local refusal pass');
  });
  // Apply cleanup separately after refusal assertion and prove course/unrelated protection.
  parseReport(runScript('src/scripts/cleanupPreviousJavaSeed.js', ['--apply']));
  assert(await Course.exists({ _id: CERTIFICATE_ID }));
  assert(await LearningSubject.exists({ slug: 'runtime-protected-unrelated' }));
  assert(await LearningSubject.exists({ _id: CLEANUP_SUBJECT_ID }));
  assert(await LearningChapter.exists({ slug: 'runtime-manual-protected' }));
  assert(await SharedNote.exists({ title: 'Manual Protected Note' }));

  console.log(JSON.stringify({ passed: true, database: DB_NAME, testCount: passed.length, tests: passed, transactionPath: 'standalone fallback passed; replica-set path unavailable' }, null, 2));
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
}

run().catch(async (error) => {
  console.error(error);
  await mongoose.disconnect().catch(() => {});
  process.exitCode = 1;
});
