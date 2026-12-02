/* Integration tests. Run: npm test (downloads a MongoDB binary on first run via mongodb-memory-server). */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret';
process.env.SUBMIT_GRACE_SECONDS = '0';

const { MongoMemoryServer } = await import('mongodb-memory-server');
const mongoose = (await import('mongoose')).default;
const request = (await import('supertest')).default;
const { default: app } = await import('../app.js');
const { default: User } = await import('../models/User.js');
const { default: ExamAttempt } = await import('../models/ExamAttempt.js');
const { sweepExpiredAttempts } = await import('../services/attempt.service.js');

let mongod;
const ctx = {};
const api = () => request(app);
const auth = (token) => ({ Authorization: `Bearer ${token}` });
const login = async (email, password) => (await api().post('/api/auth/login').send({ email, password })).body.token;

before(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  await User.create({ name: 'Admin', email: 'admin@test.com', password: 'Admin1234', role: 'admin' });
});
after(async () => {
  await mongoose.disconnect();
  await mongod.stop();
});

test('registration creates a student, rejects duplicates and weak passwords', async () => {
  const ok = await api().post('/api/auth/register').send({ name: 'Stu One', email: 'stu1@test.com', password: 'Passw0rdOK' });
  assert.equal(ok.status, 201);
  assert.equal(ok.body.user.role, 'student');
  assert.equal(ok.body.user.password, undefined);
  assert.equal((await api().post('/api/auth/register').send({ name: 'Dup', email: 'stu1@test.com', password: 'Passw0rdOK' })).status, 409);
  assert.equal((await api().post('/api/auth/register').send({ name: 'Weak', email: 'weak@test.com', password: 'short' })).status, 400);
  // self-registration cannot choose a role
  const sneaky = await api().post('/api/auth/register').send({ name: 'Sneaky', email: 'sneaky@test.com', password: 'Passw0rdOK', role: 'admin' });
  assert.equal(sneaky.body.user.role, 'student');
});

test('authentication and role-based authorization', async () => {
  assert.equal((await api().get('/api/users')).status, 401);
  assert.equal((await api().post('/api/auth/login').send({ email: 'stu1@test.com', password: 'wrong-pass1' })).status, 401);
  ctx.admin = await login('admin@test.com', 'Admin1234');
  ctx.stu1 = await login('stu1@test.com', 'Passw0rdOK');
  assert.equal((await api().get('/api/users').set(auth(ctx.stu1))).status, 403);
  assert.equal((await api().get('/api/users').set(auth(ctx.admin))).status, 200);
});

test('admin creates a teacher and a class and enrols students', async () => {
  const t = await api().post('/api/users').set(auth(ctx.admin)).send({ name: 'Teach', email: 'teach@test.com', password: 'Teach1234', role: 'teacher' });
  assert.equal(t.status, 201);
  ctx.teacher = await login('teach@test.com', 'Teach1234');
  const s2 = await api().post('/api/auth/register').send({ name: 'Stu Two', email: 'stu2@test.com', password: 'Passw0rdOK' });
  ctx.stu2 = s2.body.token;
  const cls = await api().post('/api/classes').set(auth(ctx.admin)).send({ name: 'Test Class' });
  ctx.classId = cls.body.data._id;
  const stu1Id = (await User.findOne({ email: 'stu1@test.com' }))._id.toString();
  const add = await api().post(`/api/classes/${ctx.classId}/students`).set(auth(ctx.admin)).send({ studentIds: [stu1Id] });
  assert.equal(add.status, 200);
  assert.equal(add.body.data.studentCount, 1);
});

test('question bank CRUD and validation', async () => {
  const mk = (body) => api().post('/api/questions').set(auth(ctx.teacher)).send(body);
  const base = { subject: 'Maths', topic: 'Arithmetic', difficulty: 'easy', marks: 2 };
  const q1 = await mk({ ...base, type: 'mcq', text: 'What is 2 + 2?', options: ['3', '4', '5'], correctAnswer: 1 });
  const q2 = await mk({ ...base, type: 'truefalse', text: 'Zero is an even number.', correctAnswer: true, marks: 1 });
  const q3 = await mk({ ...base, type: 'short', text: 'Define a prime number.', marks: 4, correctAnswer: 'A number with exactly two divisors' });
  assert.deepEqual([q1.status, q2.status, q3.status], [201, 201, 201]);
  ctx.q = [q1.body.data._id, q2.body.data._id, q3.body.data._id];
  assert.equal((await mk({ ...base, type: 'mcq', text: 'Bad question here', options: ['a', 'b'], correctAnswer: 5 })).status, 400);
  assert.equal((await api().post('/api/questions').set(auth(ctx.stu1)).send({ ...base, type: 'short', text: 'Not allowed here' })).status, 403);
  const list = await api().get('/api/questions?difficulty=easy&search=prime').set(auth(ctx.teacher));
  assert.equal(list.body.total, 1);
  const upd = await api().put(`/api/questions/${ctx.q[1]}`).set(auth(ctx.teacher)).send({ ...base, type: 'truefalse', text: 'Zero is an even number!', correctAnswer: true, marks: 1 });
  assert.equal(upd.status, 200);
});

test('exam creation, publishing and student visibility', async () => {
  const body = {
    title: 'Maths Quiz', subject: 'Maths', duration: 30, passingPercentage: 40,
    startDate: new Date(Date.now() - 3600000), endDate: new Date(Date.now() + 86400000),
    resultRelease: 'immediate', maxAttempts: 1,
    negativeMarking: { enabled: true, penaltyPercent: 50 },
    questions: [{ question: ctx.q[0], marks: 2 }, { question: ctx.q[1], marks: 1 }, { question: ctx.q[2], marks: 4 }],
    classes: [ctx.classId],
  };
  const created = await api().post('/api/exams').set(auth(ctx.teacher)).send(body);
  assert.equal(created.status, 201);
  assert.equal(created.body.data.totalMarks, 7);
  ctx.examId = created.body.data._id;
  // not visible while it is a draft
  assert.equal((await api().get('/api/student/exams').set(auth(ctx.stu1))).body.data.length, 0);
  assert.equal((await api().patch(`/api/exams/${ctx.examId}/publish`).set(auth(ctx.teacher)).send({ publish: true })).status, 200);
  const mine = await api().get('/api/student/exams').set(auth(ctx.stu1));
  assert.equal(mine.body.data.length, 1);
  // a student outside the class cannot see or start it
  assert.equal((await api().get('/api/student/exams').set(auth(ctx.stu2))).body.data.length, 0);
  assert.equal((await api().post(`/api/student/exams/${ctx.examId}/start`).set(auth(ctx.stu2))).status, 403);
});

test('attempt: hidden answers, autosave, isolation, submit and evaluation', async () => {
  const start = await api().post(`/api/student/exams/${ctx.examId}/start`).set(auth(ctx.stu1));
  assert.equal(start.status, 201);
  assert.ok(!JSON.stringify(start.body).includes('correctAnswer'), 'correct answers must never be sent to students');
  ctx.attemptId = start.body.attempt.id;
  const dl = new Date(start.body.attempt.deadline).getTime();
  assert.ok(dl > Date.now() && dl <= Date.now() + 30 * 60000 + 2000);

  // restarting resumes the same attempt
  const again = await api().post(`/api/student/exams/${ctx.examId}/start`).set(auth(ctx.stu1));
  assert.equal(again.body.attempt.id, ctx.attemptId);

  const save = (qid, response) => api().put(`/api/attempts/${ctx.attemptId}/answers/${qid}`).set(auth(ctx.stu1)).send({ response });
  assert.equal((await save(ctx.q[0], '1')).status, 200); // correct: +2
  assert.equal((await save(ctx.q[1], '1')).status, 400); // invalid true/false value
  assert.equal((await save(ctx.q[1], 'false')).status, 200); // wrong: -0.5
  assert.equal((await save(ctx.q[2], 'A prime has exactly two divisors: 1 and itself.')).status, 200);

  // another student cannot read or write this attempt
  assert.equal((await api().get(`/api/attempts/${ctx.attemptId}`).set(auth(ctx.stu2))).status, 403);
  assert.equal((await api().put(`/api/attempts/${ctx.attemptId}/answers/${ctx.q[0]}`).set(auth(ctx.stu2)).send({ response: '0' })).status, 403);

  const resumed = await api().get(`/api/attempts/${ctx.attemptId}`).set(auth(ctx.stu1));
  assert.equal(resumed.body.answers[ctx.q[0]].response, '1');

  const sub = await api().post(`/api/attempts/${ctx.attemptId}/submit`).set(auth(ctx.stu1)).send({});
  assert.equal(sub.status, 200);
  assert.equal(sub.body.attempt.status, 'submitted'); // short answer still needs grading
  assert.equal((await save(ctx.q[0], '0')).status, 409); // no edits after submit
  assert.equal((await api().post(`/api/student/exams/${ctx.examId}/start`).set(auth(ctx.stu1))).status, 409); // single attempt only

  const hidden = await api().get(`/api/student/results/${ctx.attemptId}`).set(auth(ctx.stu1));
  assert.equal(hidden.body.data.resultVisible, false);
});

test('manual evaluation releases the result with correct totals', async () => {
  const pending = await api().get('/api/evaluations/pending').set(auth(ctx.teacher));
  assert.equal(pending.body.data.length, 1);
  const detail = await api().get(`/api/evaluations/attempts/${ctx.attemptId}`).set(auth(ctx.teacher));
  const shortAns = detail.body.answers.find((a) => a.needsManualGrading);
  assert.equal((await api().put(`/api/evaluations/answers/${shortAns.answerId}`).set(auth(ctx.teacher)).send({ marksAwarded: 9 })).status, 400); // above max
  assert.equal((await api().put(`/api/evaluations/answers/${shortAns.answerId}`).set(auth(ctx.stu1)).send({ marksAwarded: 3 })).status, 403);
  const graded = await api().put(`/api/evaluations/answers/${shortAns.answerId}`).set(auth(ctx.teacher)).send({ marksAwarded: 3, feedback: 'Good' });
  assert.equal(graded.status, 200);
  // 2 (correct MCQ) - 0.5 (wrong T/F, 50% penalty of 1 mark) + 3 (short) = 4.5 of 7
  assert.equal(graded.body.attempt.status, 'evaluated');
  assert.equal(graded.body.attempt.obtainedMarks, 4.5);
  assert.equal(graded.body.attempt.percentage, 64.29);

  const result = await api().get(`/api/student/results/${ctx.attemptId}`).set(auth(ctx.stu1));
  assert.equal(result.body.data.resultVisible, true);
  assert.equal(result.body.data.obtainedMarks, 4.5);
  assert.ok(result.body.data.questions.every((q) => q.correctAnswer !== undefined));

  const an = await api().get(`/api/analytics/exams/${ctx.examId}`).set(auth(ctx.teacher));
  assert.equal(an.body.summary.evaluatedAttempts, 1);
  assert.equal(an.body.summary.highest, 4.5);
  const csv = await api().get(`/api/analytics/exams/${ctx.examId}/report.csv`).set(auth(ctx.teacher));
  assert.match(csv.text, /Stu One/);
});

test('timer expiry: server auto-submits an expired attempt', async () => {
  const exam = await api().post('/api/exams').set(auth(ctx.teacher)).send({
    title: 'Timed Quiz', subject: 'Maths', duration: 1,
    startDate: new Date(Date.now() - 3600000), endDate: new Date(Date.now() + 86400000), resultRelease: 'immediate',
    questions: [{ question: ctx.q[0], marks: 2 }], classes: [ctx.classId],
  });
  await api().patch(`/api/exams/${exam.body.data._id}/publish`).set(auth(ctx.teacher)).send({ publish: true });
  const start = await api().post(`/api/student/exams/${exam.body.data._id}/start`).set(auth(ctx.stu1));
  const id = start.body.attempt.id;
  await api().put(`/api/attempts/${id}/answers/${ctx.q[0]}`).set(auth(ctx.stu1)).send({ response: '1' });

  await ExamAttempt.updateOne({ _id: id }, { deadline: new Date(Date.now() - 5000) }); // simulate the clock running out
  const late = await api().put(`/api/attempts/${id}/answers/${ctx.q[0]}`).set(auth(ctx.stu1)).send({ response: '0' });
  assert.equal(late.status, 409);
  assert.equal(await sweepExpiredAttempts(), 1);

  const attempt = await ExamAttempt.findById(id);
  assert.equal(attempt.submissionType, 'auto');
  assert.equal(attempt.status, 'evaluated');
  assert.equal(attempt.obtainedMarks, 2); // the saved answer (not the rejected late edit) was scored

  const logs = await api().get('/api/admin/audit-logs?action=EXAM_AUTO_SUBMITTED').set(auth(ctx.admin));
  assert.equal(logs.body.total, 1);
});

test('admin dashboard, role change audit and deactivation', async () => {
  const stats = await api().get('/api/admin/stats').set(auth(ctx.admin));
  assert.ok(stats.body.stats.students >= 2 && stats.body.stats.attempts >= 2);
  const stu2 = await User.findOne({ email: 'stu2@test.com' });
  assert.equal((await api().patch(`/api/users/${stu2._id}/role`).set(auth(ctx.admin)).send({ role: 'teacher' })).status, 200);
  assert.equal((await api().get('/api/admin/audit-logs?action=ROLE_CHANGED').set(auth(ctx.admin))).body.total, 1);
  assert.equal((await api().patch(`/api/users/${stu2._id}/status`).set(auth(ctx.admin)).send({ isActive: false })).status, 200);
  assert.equal((await api().get('/api/auth/me').set(auth(ctx.stu2))).status, 403); // deactivated users are locked out immediately
});
