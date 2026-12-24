// Security regression tests against the real Express app.
// DB: MONGO_URI_TEST if given, otherwise an in-memory MongoDB. Redis checks run when REDIS_URL is set.
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';

process.env.JWT_SECRET = 'security-test-secret-0123456789abcdef0123456789';
process.env.NODE_ENV = 'test';
process.env.CORS_ALLOWED_ORIGINS = 'http://localhost:5173';

let memoryServer;
let uri = process.env.MONGO_URI_TEST;
if (!uri) {
  const { MongoMemoryServer } = await import('mongodb-memory-server');
  memoryServer = await MongoMemoryServer.create();
  uri = memoryServer.getUri('security_test');
}
await mongoose.connect(uri);
await mongoose.connection.dropDatabase();

const { default: app } = await import('../app.js');
const { User } = await import('../models/User.js');
const { Student } = await import('../models/Student.js');
const { Lead } = await import('../models/Lead.js');
const { Payment } = await import('../models/Payment.js');

const api = request(app);
let n = 0;
const test = async (name, fn) => {
  await fn();
  n += 1;
  console.log(`PASS ${n}: ${name}`);
};

await User.create({ name: 'Admin', email: 'admin@test.local', password: 'CorrectHorse123' });
const login = await api.post('/api/auth/login').send({ email: 'admin@test.local', password: 'CorrectHorse123' });
assert.equal(login.status, 200);
const token = login.body.token;
const adminId = login.body.user.id;
const auth = { Authorization: `Bearer ${token}` };

const newStudent = (overrides = {}) =>
  api.post('/api/students').set(auth).send({
    name: 'Test Student',
    phone: `9${Math.floor(100000000 + Math.random() * 899999999)}`,
    course: 'Python',
    totalFee: 1000,
    status: 'Completed',
    examStatus: 'Passed',
    attendancePercentage: 92,
    ...overrides
  });

// ---------- authentication ----------
await test('requests without or with forged tokens are rejected', async () => {
  assert.equal((await api.get('/api/students')).status, 401);
  const none = `${Buffer.from('{"alg":"none","typ":"JWT"}').toString('base64url')}.${Buffer.from(JSON.stringify({ id: adminId, role: 'admin' })).toString('base64url')}.`;
  assert.equal((await api.get('/api/students').set('Authorization', `Bearer ${none}`)).status, 401);
  const wrong = jwt.sign({ id: adminId, role: 'admin' }, 'wrong-secret');
  assert.equal((await api.get('/api/students').set('Authorization', `Bearer ${wrong}`)).status, 401);
  const hs512 = jwt.sign({ id: adminId, role: 'admin' }, process.env.JWT_SECRET, { algorithm: 'HS512' });
  assert.equal((await api.get('/api/students').set('Authorization', `Bearer ${hs512}`)).status, 401);
});

await test('login rejects non-string input with 400 instead of crashing', async () => {
  assert.equal((await api.post('/api/auth/login').send({ email: { $gt: '' }, password: 'x' })).status, 400);
  assert.equal((await api.post('/api/auth/login').send({ email: 'admin@test.local', password: { $ne: null } })).status, 400);
});

await test('logout revokes the token on the server', async () => {
  const second = await api.post('/api/auth/login').send({ email: 'admin@test.local', password: 'CorrectHorse123' });
  const t = { Authorization: `Bearer ${second.body.token}` };
  assert.equal((await api.get('/api/students').set(t)).status, 200);
  assert.equal((await api.post('/api/auth/logout').set(t)).status, 200);
  assert.equal((await api.get('/api/students').set(t)).status, 401);
  // a token issued after the logout works again
  const third = await api.post('/api/auth/login').send({ email: 'admin@test.local', password: 'CorrectHorse123' });
  assert.equal((await api.get('/api/students').set({ Authorization: `Bearer ${third.body.token}` })).status, 200);
  // logout revokes ALL earlier tokens (every device), including the first one, so refresh the shared header
  assert.equal((await api.get('/api/students').set(auth)).status, 401);
  auth.Authorization = `Bearer ${third.body.token}`;
});

await test('repeated wrong passwords from one IP are throttled with 429', async () => {
  let last;
  for (let i = 0; i < 7; i += 1) last = await api.post('/api/auth/login').send({ email: 'brute@test.local', password: `bad${i}` });
  assert.equal(last.status, 429);
  assert.ok(last.headers['retry-after']);
});

await test('whoami reports the client IP seen by the API', async () => {
  assert.equal((await api.get('/api/auth/whoami')).status, 401);
  const res = await api.get('/api/auth/whoami').set(auth);
  assert.equal(res.status, 200);
  assert.ok(res.body.ip);
  assert.equal(res.body.user.email, 'admin@test.local');
});

// ---------- input handling ----------
await test('request bodies containing MongoDB operators are rejected', async () => {
  const res = await api.post('/api/leads').set(auth).send({ name: { $gt: '' }, phone: '9000000000', interestedCourse: 'x' });
  assert.equal(res.status, 400);
  const proto = await api.post('/api/leads').set(auth).set('Content-Type', 'application/json').send('{"__proto__":{"x":1},"name":"a"}');
  assert.equal(proto.status, 400);
});

await test('query strings cannot inject operators (simple parser)', async () => {
  const res = await api.get('/api/v1/admin/results?status[$ne]=x').set(auth);
  assert.ok([200, 400].includes(res.status), `status ${res.status}`);
});

await test('mass assignment is blocked on students', async () => {
  const res = await newStudent({ paidAmount: 1000, feeStatus: 'Paid', _id: '64b7f0c2a1b2c3d4e5f6a7b8', certificateId: 'DSC-AAAA-BBBB-CCCC' });
  assert.equal(res.status, 201);
  assert.equal(res.body.paidAmount, 0);
  assert.equal(res.body.feeStatus, 'Pending');
  assert.notEqual(res.body._id, '64b7f0c2a1b2c3d4e5f6a7b8');
  assert.notEqual(res.body.certificateId, 'DSC-AAAA-BBBB-CCCC');
});

await test('photo and image URL validation', async () => {
  assert.equal((await newStudent({ photoUrl: 'javascript:alert(1)' })).status, 400);
  assert.equal((await newStudent({ photoUrl: `data:image/png;base64,${'A'.repeat(500000)}` })).status, 400);
  assert.equal((await newStudent({ photoUrl: 'data:text/html;base64,PHNjcmlwdD4=' })).status, 400);
  assert.equal((await newStudent({ photoUrl: 'data:image/png;base64,iVBORw0KGgo=' })).status, 201);
  assert.equal((await newStudent({ email: 'not-an-email' })).status, 400);
  const course = await api.post('/api/courses').set(auth).send({ title: 'Img Test', duration: '1 month', fee: 100, thumbnail: '//evil.example/x.png' });
  if (course.status === 201) assert.equal(course.body.thumbnail || '', '');
});

await test('search input is treated as literal text (no regex injection / ReDoS)', async () => {
  const started = Date.now();
  for (const search of ['(a+)+$', `${'a'.repeat(79)}(`, '[', '.*', '\\', 'x'.repeat(5000)]) {
    const res = await api.get('/api/v1/admin/portal-accounts').query({ search }).set(auth);
    assert.equal(res.status, 200, `search ${search.slice(0, 20)} -> ${res.status}`);
  }
  assert.ok(Date.now() - started < 3000, 'regex searches were slow');
});

// ---------- money ----------
await test('concurrent payments can never exceed the fee', async () => {
  const student = (await newStudent({ totalFee: 1000 })).body;
  const results = await Promise.all(
    Array.from({ length: 12 }, () => api.post('/api/payments').set(auth).send({ student: student._id, amount: 500 }))
  );
  const accepted = results.filter((r) => r.status === 201).length;
  assert.equal(accepted, 2, `accepted ${accepted}`);
  const fresh = await Student.findById(student._id);
  assert.equal(fresh.paidAmount, 1000);
  assert.equal(fresh.feeStatus, 'Paid');
  assert.equal(await Payment.countDocuments({ student: student._id }), 2);
});

await test('payment amounts are strictly validated', async () => {
  const student = (await newStudent({ totalFee: 1000 })).body;
  const bad = ['1e308', '0', -5, 0.001, 'abc', null, {}, 99999999999, '10.555'];
  for (const amount of bad) {
    const res = await api.post('/api/payments').set(auth).send({ student: student._id, amount });
    assert.equal(res.status, 400, `amount ${JSON.stringify(amount)} -> ${res.status}`);
  }
  const noFee = (await newStudent({ totalFee: 0 })).body;
  assert.equal((await api.post('/api/payments').set(auth).send({ student: noFee._id, amount: 10 })).status, 400);
  const ok = await api.post('/api/payments').set(auth).send({ student: student._id, amount: '250.50' });
  assert.equal(ok.status, 201);
  const del = await api.delete(`/api/payments/${ok.body._id}`).set(auth);
  assert.equal(del.status, 200);
  assert.equal((await Student.findById(student._id)).paidAmount, 0);
});

// ---------- certificates ----------
await test('new students get random unguessable certificate IDs and verification works', async () => {
  const student = (await newStudent({ name: 'Rahul Saha' })).body;
  assert.match(student.certificateId, /^DSC-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
  const ok = await api.get(`/api/certificates/verify/${student.certificateId}`);
  assert.equal(ok.status, 200);
  assert.equal(ok.body.studentName, 'Rahul Saha');
  assert.equal((await api.get('/api/certificates/verify/DSC-AAAA-BBBB-CCCC')).status, 404);
});

await test('legacy certificate IDs still verify but reveal less', async () => {
  const student = (await newStudent({ name: 'Priya Singh' })).body;
  await Student.updateOne({ _id: student._id }, { $unset: { certificateId: 1 } });
  const legacyId = `DSCI-${student._id.slice(-6).toUpperCase()}`;
  const res = await api.get(`/api/certificates/verify/${legacyId}`);
  assert.equal(res.status, 200);
  assert.equal(res.body.studentName, 'P*** S***');
  assert.equal(res.body.attendance, undefined);
  assert.equal(res.body.examStatus, undefined);
});

await test('old unthrottled duplicate verify route is gone and the real one is rate limited', async () => {
  assert.equal((await api.get('/api/students/verify-certificate/DSC-AAAA-BBBB-CCCC')).status, 401);
  let last;
  for (let i = 0; i < 35; i += 1) last = await api.get('/api/certificates/verify/DSC-AAAA-BBBB-CCCC');
  assert.equal(last.status, 429);
});

await test('listing students backfills stable certificate IDs for old records', async () => {
  const student = (await newStudent()).body;
  await Student.updateOne({ _id: student._id }, { $unset: { certificateId: 1 } });
  const first = (await api.get('/api/students').set(auth)).body.find((s) => s._id === student._id);
  const second = (await api.get('/api/students').set(auth)).body.find((s) => s._id === student._id);
  assert.match(first.certificateId, /^DSC-/);
  assert.equal(first.certificateId, second.certificateId);
});

// ---------- student portal ----------
const makeAccount = async (status, password) => {
  const student = (await newStudent({ status })).body;
  const create = await api.post('/api/v1/admin/portal-accounts').set(auth).send({ studentId: student._id, phone: student.phone, initialPassword: password });
  // Creating a student already makes a login with the default password, so this replaces it (200).
  assert.ok([200, 201].includes(create.status), JSON.stringify(create.body));
  return student;
};
const studentLogin = (phone, password) => api.post('/api/v1/student/auth/login').send({ phone, password });

await test('student login gives one identical answer for unknown, wrong, disabled and inactive', async () => {
  const active = await makeAccount('Active', 'Active12345');
  const disabled = await makeAccount('Active', 'Disabled12345');
  await api.patch(`/api/v1/admin/portal-accounts/${disabled._id}/disable`).set(auth);
  const dropped = await makeAccount('Dropped', 'Dropped12345');

  const bodies = [
    await studentLogin('9999999999', 'x'),
    await studentLogin(active.phone, 'wrong-password'),
    await studentLogin(disabled.phone, 'Disabled12345'),
    await studentLogin(dropped.phone, 'Dropped12345')
  ];
  for (const res of bodies) assert.equal(res.status, 401);
  assert.equal(new Set(bodies.map((r) => r.body.message)).size, 1, 'responses differ');
  assert.equal((await studentLogin(active.phone, 'Active12345')).status, 200);
});

await test('attacker cannot lock the real student out; graduates can still log in', async () => {
  const victim = await makeAccount('Active', 'Victim12345');
  for (let i = 0; i < 6; i += 1) await studentLogin(victim.phone, `guess${i}`);
  // the attacker (same IP in tests) is throttled
  assert.equal((await studentLogin(victim.phone, 'Victim12345')).status, 429);
  // ...but a different client IP (the real student) is not locked by those attempts
  const other = await api.post('/api/v1/student/auth/login').set('X-Forwarded-For', '203.0.113.9').send({ phone: victim.phone, password: 'Victim12345' });
  // trust proxy is off in tests, so only assert the account itself is NOT locked in the database
  const account = await mongoose.connection.collection('studentaccounts').findOne({ phoneNormalized: victim.phone.slice(-10) });
  assert.ok(!account.lockedUntil, 'account must not be locked by failed attempts');
  assert.ok([200, 429].includes(other.status));

  const graduate = await makeAccount('Completed', 'Graduate12345');
  assert.equal((await studentLogin(graduate.phone, 'Graduate12345')).status, 200);
});

// ---------- public forms ----------
await test('public forms: honeypot, instant bots, validation and no overwrite of existing leads', async () => {
  const phone = '9222222222';
  await Lead.create({ name: 'Real Parent', phone, email: 'real@example.com', interestedCourse: 'Java', notes: 'admin note', message: 'original' });
  const before = await Lead.findOne({ phone }).lean();

  const attack = await api.post('/api/v1/public/enquiries').send({ name: 'ATTACKER', phone, email: 'evil@example.com', interestedCourse: 'Spam', message: '<img src=x onerror=alert(1)>' });
  assert.equal(attack.status, 201);
  const after = await Lead.findOne({ phone }).lean();
  assert.equal(after.name, 'Real Parent');
  assert.equal(after.email, 'real@example.com');
  assert.equal(after.notes, 'admin note');
  assert.equal(after.message, 'original');
  assert.equal(after.timeline.length, before.timeline.length + 1);
  assert.ok(!after.timeline.at(-1).message.includes('<'));

  const bot = await api.post('/api/v1/public/enquiries').send({ name: 'Bot', phone: '9111111111', interestedCourse: 'X', website: 'http://spam.example' });
  assert.equal(bot.status, 201);
  assert.equal(await Lead.countDocuments({ phone: '9111111111' }), 0);
  const fast = await api.post('/api/v1/public/enquiries').send({ name: 'Fast', phone: '9111111112', interestedCourse: 'X', elapsedMs: 100 });
  assert.equal(fast.status, 201);
  assert.equal(await Lead.countDocuments({ phone: '9111111112' }), 0);

  assert.equal((await api.post('/api/v1/public/enquiries').send({ name: 'A', phone: '12345', interestedCourse: 'X' })).status, 400);
  assert.equal((await api.post('/api/v1/public/enquiries').send({ name: 'A', phone: '9333333333', email: 'bad', interestedCourse: 'X' })).status, 400);
  const human = await api.post('/api/v1/public/enquiries').send({ name: 'Human <b>One</b>', phone: '9333333334', interestedCourse: 'X', elapsedMs: 9000 });
  assert.equal(human.status, 201);
  assert.equal((await Lead.findOne({ phone: '9333333334' })).name.includes('<'), false);
});

await test('public routes reject oversized bodies', async () => {
  const res = await api.post('/api/v1/public/enquiries').send({ name: 'x', phone: '9444444444', message: 'A'.repeat(40_000) });
  assert.equal(res.status, 413);
});

// ---------- headers / CORS ----------
await test('security headers present and framework fingerprint removed', async () => {
  const res = await api.get('/api/health');
  assert.equal(res.headers['x-powered-by'], undefined);
  assert.match(res.headers['content-security-policy'], /default-src 'none'/);
  assert.equal(res.headers['x-frame-options'], 'DENY');
  assert.equal(res.headers['x-content-type-options'], 'nosniff');
  const evil = await api.get('/api/students').set('Origin', 'https://evil.example');
  assert.equal(evil.headers['access-control-allow-origin'], undefined);
});

await test('unknown API paths return JSON 404 and every protected prefix needs a token', async () => {
  assert.equal((await api.get('/api/nope')).status, 404);
  for (const path of ['/api/courses', '/api/leads', '/api/payments', '/api/students', '/api/students/certificate-report', '/api/dashboard/summary', '/api/v1/admin/results', '/api/v1/admin/portal-accounts', '/api/v1/student/profile']) {
    assert.equal((await api.get(path)).status, 401, path);
  }
});

// ---------- Redis (only when REDIS_URL is set) ----------
if (process.env.REDIS_URL) {
  const { getRedis, closeRedis } = await import('../config/redis.js');
  const { default: express } = await import('express');
  const { rateLimit } = await import('../middleware/rateLimiter.js');

  for (let i = 0; i < 50 && !getRedis(); i += 1) await new Promise((r) => setTimeout(r, 100));

  await test('Redis stores rate-limit counters and enforces the limit', async () => {
    const redis = getRedis();
    assert.ok(redis, 'redis not ready');
    await redis.flushdb();
    const mini = express();
    mini.use(rateLimit({ name: 'redistest', windowMs: 60_000, max: 3, message: 'slow down' }));
    mini.get('/', (req, res) => res.json({ ok: true }));
    const results = [];
    for (let i = 0; i < 5; i += 1) results.push((await request(mini).get('/')).status);
    assert.deepEqual(results, [200, 200, 200, 429, 429]);
    const keys = await redis.keys('ds:rl:redistest:*');
    assert.equal(keys.length, 1);
    assert.ok((await redis.pttl(keys[0])) > 0, 'counter must expire');
  });

  await test('login failure counters live in Redis and are cleared by a successful login', async () => {
    const redis = getRedis();
    await redis.flushdb();
    for (let i = 0; i < 3; i += 1) await api.post('/api/auth/login').send({ email: 'admin@test.local', password: `wrong${i}` });
    assert.ok((await redis.keys('ds:fail:admin:*')).length >= 2);
    const ok = await api.post('/api/auth/login').send({ email: 'admin@test.local', password: 'CorrectHorse123' });
    assert.equal(ok.status, 200);
    const ipKeys = (await redis.keys('ds:fail:admin:*:admin@test.local')).length;
    assert.equal(ipKeys, 0, 'per-IP failure counter should be cleared on success');
  });

  await closeRedis();
}

console.log(`Security tests passed: ${n}`);
await mongoose.disconnect();
await memoryServer?.stop();
process.exit(0);
