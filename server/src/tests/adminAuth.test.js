import 'express-async-errors';
import assert from 'node:assert/strict';
import express from 'express';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import authRoutes from '../routes/authRoutes.js';
import dashboardRoutes from '../routes/dashboardRoutes.js';
import { Course } from '../models/Course.js';
import { Enrollment } from '../models/Enrollment.js';
import { Payment } from '../models/Payment.js';
import { Student } from '../models/Student.js';
import { User } from '../models/User.js';

const passed = [];
const test = async (name, fn) => {
  await fn();
  passed.push(name);
  console.log(`PASS ${passed.length}: ${name}`);
};

function makeApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/auth', authRoutes);
  app.use('/api/dashboard', dashboardRoutes);
  app.use((error, req, res, next) => res.status(500).json({ message: 'Server error' }));
  return app;
}

async function runFrontendSessionTests() {
  const storage = new Map();
  global.localStorage = {
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, String(value)),
    removeItem: (key) => storage.delete(key)
  };
  global.window = new EventTarget();
  const client = await import('../../../client/src/api/client.js');

  await test('Admin login and dashboard use one API base URL', async () => {
    assert.equal(client.API_URL, '/api');
  });

  await test('logout clears canonical and legacy authentication keys', async () => {
    storage.set(client.ADMIN_TOKEN_KEY, 'token');
    storage.set(client.ADMIN_USER_KEY, '{}');
    storage.set('token', 'legacy');
    storage.set('user', '{}');
    client.clearSession();
    assert.equal(storage.size, 0);
  });

  await test('stale browser token is cleared after authenticated 401', async () => {
    client.setSession({ token: 'stale', user: { id: '1', name: 'Admin', email: 'safe@example.invalid', role: 'admin' } });
    global.fetch = async () => new Response(JSON.stringify({ message: 'Authentication session is no longer valid' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' }
    });
    await assert.rejects(() => client.api('/dashboard/summary'), (error) => error.status === 401);
    assert.equal(client.getToken(), null);
    assert.equal(client.getUser(), null);
  });
}

let mongo;
try {
  process.env.JWT_SECRET = 'admin-auth-test-secret-that-is-long-and-isolated';
  const testDbName = 'ds_ai_content_assignment_test';
  const reuseLocal = process.env.MONGO_TEST_REUSE === '1';
  if (reuseLocal) {
    assert.ok(process.env.MONGO_URI_TEST?.includes(`/${testDbName}`), `MONGO_URI_TEST must target ${testDbName}`);
    assert.notEqual(process.env.MONGO_URI_TEST, process.env.MONGO_URI, 'Test URI cannot be the application database URI');
  } else {
    mongo = await MongoMemoryServer.create({ instance: { dbName: testDbName } });
  }
  await mongoose.connect(reuseLocal ? process.env.MONGO_URI_TEST : mongo.getUri(), { dbName: testDbName });
  await mongoose.connection.dropDatabase();
  const app = makeApp();
  const admin = await User.create({ name: 'Test Admin', email: 'admin@example.invalid', password: 'StrongTestPassword!2' });

  await test('valid Admin login', async () => {
    const response = await request(app).post('/api/auth/login').send({ email: admin.email, password: 'StrongTestPassword!2' });
    assert.equal(response.status, 200);
    assert.ok(response.body.token);
    assert.equal(response.body.user.email, admin.email);
    assert.equal(response.body.user.password, undefined);
  });

  await test('invalid Admin password', async () => {
    const response = await request(app).post('/api/auth/login').send({ email: admin.email, password: 'incorrect' });
    assert.equal(response.status, 401);
  });

  const token = jwt.sign({ id: admin._id.toString(), role: 'admin' }, process.env.JWT_SECRET, { algorithm: 'HS256' });
  await test('valid token and existing Admin can load dashboard', async () => {
    const response = await request(app).get('/api/dashboard/summary').set('Authorization', `Bearer ${token}`);
    assert.equal(response.status, 200);
  });

  await test('dashboard returns actual primary and optional counts', async () => {
    const course = await Course.create({ title: 'Test Course', duration: '1 month', fee: 1 });
    const student = await Student.create({ name: 'Test Student', phone: '9999999999', course: course.title });
    await Payment.create({ student, amount: 1 });
    await Enrollment.create({ student, course, grantedBy: admin });
    const response = await request(app).get('/api/dashboard/summary').set('Authorization', `Bearer ${token}`);
    assert.deepEqual(
      { courses: response.body.courses, students: response.body.students, payments: response.body.payments, enrollments: response.body.enrollments },
      { courses: 1, students: 1, payments: 1, enrollments: 1 }
    );
  });

  await test('valid token for missing Admin is rejected cleanly', async () => {
    const missingToken = jwt.sign({ id: new mongoose.Types.ObjectId().toString(), role: 'admin' }, process.env.JWT_SECRET);
    const response = await request(app).get('/api/dashboard/summary').set('Authorization', `Bearer ${missingToken}`);
    assert.equal(response.status, 401);
    assert.equal(response.body.message, 'Authentication session is no longer valid');
  });

  await test('expired Admin token is rejected', async () => {
    const expired = jwt.sign({ id: admin._id.toString(), role: 'admin' }, process.env.JWT_SECRET, { expiresIn: -1 });
    const response = await request(app).get('/api/dashboard/summary').set('Authorization', `Bearer ${expired}`);
    assert.equal(response.status, 401);
  });

  await test('malformed Admin token is rejected', async () => {
    const response = await request(app).get('/api/dashboard/summary').set('Authorization', 'Bearer malformed.token');
    assert.equal(response.status, 401);
  });

  await runFrontendSessionTests();
  console.log(`Admin authentication tests passed: ${passed.length}`);
} finally {
  if (mongoose.connection.readyState) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
}
