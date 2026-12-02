/* Seeds demo data. WARNING: wipes all collections. Run with: npm run seed */
import mongoose from 'mongoose';
import env from '../config/env.js';
import { connectDB } from '../config/db.js';
import User from '../models/User.js';
import Class from '../models/Class.js';
import Question from '../models/Question.js';
import Exam from '../models/Exam.js';
import ExamQuestion from '../models/ExamQuestion.js';
import ExamAssignment from '../models/ExamAssignment.js';
import ExamAttempt from '../models/ExamAttempt.js';
import Answer from '../models/Answer.js';
import AuditLog from '../models/AuditLog.js';
import { finalizeAttempt } from '../services/attempt.service.js';
import { logAudit } from '../services/audit.service.js';
import { AUDIT } from '../utils/constants.js';

if (env.NODE_ENV === 'production' && !process.argv.includes('--force')) {
  console.error('Refusing to seed in production without --force');
  process.exit(1);
}

const DAY = 86400000;
const now = Date.now();
let seedState = 42;
const rand = () => ((seedState = (seedState * 1664525 + 1013904223) % 4294967296) / 4294967296);

const DEMO = {
  admin: { name: 'Aarav Admin', email: 'admin@exam.com', password: 'Admin@123' },
  teachers: [
    { name: 'Priya Sharma', email: 'teacher1@exam.com', password: 'Teacher@123' },
    { name: 'Rahul Verma', email: 'teacher2@exam.com', password: 'Teacher@123' },
  ],
  students: [
    ['Ananya Singh', 'student1@exam.com', 'CS2024-001'],
    ['Rohan Mehta', 'student2@exam.com', 'CS2024-002'],
    ['Isha Kapoor', 'student3@exam.com', 'CS2024-003'],
    ['Karan Joshi', 'student4@exam.com', 'CS2024-004'],
    ['Meera Nair', 'student5@exam.com', 'CS2024-005'],
    ['Vikram Rao', 'student6@exam.com', 'CS2024-006'],
  ],
  studentPassword: 'Student@123',
};

const mcq = (subject, topic, text, options, correct, difficulty, marks) => ({ type: 'mcq', subject, topic, text, options, correctAnswer: String(correct), difficulty, marks });
const tf = (subject, topic, text, value, difficulty, marks) => ({ type: 'truefalse', subject, topic, text, correctAnswer: String(value), difficulty, marks });
const short = (subject, topic, text, model, difficulty, marks) => ({ type: 'short', subject, topic, text, correctAnswer: model, difficulty, marks });

const DB = 'Database Systems', OS = 'Operating Systems', NET = 'Computer Networks', MATH = 'Discrete Mathematics';
const csQuestions = [
  mcq(DB, 'Normalization', 'Which normal form removes partial dependencies?', ['1NF', '2NF', '3NF', 'BCNF'], 1, 'easy', 2),
  mcq(DB, 'SQL', 'Which SQL clause filters groups after GROUP BY?', ['WHERE', 'HAVING', 'ORDER BY', 'LIMIT'], 1, 'easy', 2),
  mcq(DB, 'Keys', 'Which key uniquely identifies each row in a table?', ['Foreign key', 'Primary key', 'Alternate index', 'Super column'], 1, 'easy', 2),
  mcq(DB, 'Transactions', 'Which ACID property guarantees that committed data survives a crash?', ['Atomicity', 'Consistency', 'Isolation', 'Durability'], 3, 'medium', 2),
  mcq(DB, 'SQL', 'Which join returns all rows from the left table and the matching rows from the right table?', ['INNER JOIN', 'LEFT OUTER JOIN', 'CROSS JOIN', 'SELF JOIN'], 1, 'medium', 2),
  tf(DB, 'Normalization', 'A relation in BCNF is always in 3NF.', true, 'medium', 1),
  tf(DB, 'Keys', 'A foreign key must reference a primary key or unique key of a table.', true, 'medium', 1),
  tf(DB, 'SQL', 'DELETE and TRUNCATE are both DDL commands.', false, 'hard', 1),
  mcq(DB, 'NoSQL', 'In MongoDB, which structure stores documents?', ['Table', 'Collection', 'Tuple', 'Schema'], 1, 'easy', 1),
  mcq(OS, 'Scheduling', 'Which scheduling algorithm can cause starvation of long processes?', ['FCFS', 'Round Robin', 'Shortest Job First', 'None of these'], 2, 'medium', 2),
  mcq(OS, 'Deadlocks', 'Which of these is NOT a necessary condition for deadlock?', ['Mutual exclusion', 'Hold and wait', 'Preemption of resources', 'Circular wait'], 2, 'hard', 2),
  tf(OS, 'Threads', 'A thread shares the address space of its parent process.', true, 'easy', 1),
  mcq(OS, 'Memory', 'What does a page table map?', ['Files to disk blocks', 'Virtual pages to physical frames', 'Processes to threads', 'Threads to CPUs'], 1, 'medium', 2),
  short(OS, 'Processes', 'Explain the difference between a process and a thread.', 'A process has its own address space and resources; threads share the process address space and resources.', 'medium', 5),
  short(OS, 'Deadlocks', 'What is a deadlock? Name one way to prevent it.', 'Processes wait forever for resources held by each other; prevent by breaking one of the four Coffman conditions.', 'hard', 5),
  mcq(OS, 'Memory', 'Which technique can cause external fragmentation?', ['Paging', 'Segmentation', 'Fixed partitioning', 'Demand paging'], 1, 'medium', 2),
  mcq(NET, 'OSI Model', 'Which OSI layer is responsible for routing packets?', ['Data Link', 'Network', 'Transport', 'Session'], 1, 'easy', 2),
  mcq(NET, 'Protocols', 'Which protocol provides reliable, connection-oriented delivery?', ['UDP', 'IP', 'TCP', 'ICMP'], 2, 'easy', 2),
  tf(NET, 'Protocols', 'HTTP is a stateless protocol.', true, 'easy', 1),
  short(NET, 'Web', 'Describe what happens when you type a URL into a browser and press Enter.', 'DNS lookup, TCP/TLS connection, HTTP request, server response, browser renders the page.', 'medium', 5),
];
const mathQuestions = [
  mcq(MATH, 'Numbers', 'What is the value of 2^10?', ['512', '1024', '2048', '1000'], 1, 'easy', 1),
  mcq(MATH, 'Graph Theory', 'How many edges does the complete graph K5 have?', ['5', '8', '10', '20'], 2, 'medium', 2),
  tf(MATH, 'Number Theory', 'The sum of two odd integers is always even.', true, 'easy', 1),
  short(MATH, 'Combinatorics', 'State the pigeonhole principle.', 'If n items are placed into m containers and n > m, at least one container holds more than one item.', 'easy', 3),
];

async function createExam({ teacher, title, subject, description, instructions, questions, classes, startDate, endDate, duration, resultRelease, negative = false, published = true }) {
  const exam = await Exam.create({
    title, subject, description, instructions, duration, startDate, endDate, resultRelease,
    negativeMarking: { enabled: negative, penaltyPercent: 25 },
    totalMarks: questions.reduce((s, q) => s + q.marks, 0),
    isPublished: published,
    createdBy: teacher._id,
  });
  await ExamQuestion.insertMany(questions.map((q, i) => ({ exam: exam._id, question: q._id, marks: q.marks, order: i })));
  await ExamAssignment.insertMany(classes.map((c) => ({ exam: exam._id, class: c._id, assignedBy: teacher._id })));
  await logAudit({ user: teacher, action: AUDIT.EXAM_CREATED, entityType: 'Exam', entityId: exam._id, details: { title } });
  if (published) await logAudit({ user: teacher, action: AUDIT.EXAM_PUBLISHED, entityType: 'Exam', entityId: exam._id, details: { title } });
  return exam;
}

function simulateResponses(questions, accuracy) {
  return questions.map((q) => {
    if (rand() < 0.08) return { question: q._id, response: '' };
    if (q.type === 'short') return { question: q._id, response: 'A process owns its address space and resources, while threads inside it share them and are cheaper to create and switch between.' };
    const correct = rand() < accuracy;
    if (correct) return { question: q._id, response: q.correctAnswer };
    if (q.type === 'truefalse') return { question: q._id, response: q.correctAnswer === 'true' ? 'false' : 'true' };
    const wrong = q.options.map((_, i) => String(i)).filter((i) => i !== q.correctAnswer);
    return { question: q._id, response: wrong[Math.floor(rand() * wrong.length)] };
  });
}

async function seedAttempt(exam, student, questions, accuracy, startedAt, minutesUsed) {
  const attempt = await ExamAttempt.create({
    exam: exam._id, student: student._id, attemptNumber: 1, startedAt,
    deadline: new Date(startedAt.getTime() + exam.duration * 60000), totalMarks: exam.totalMarks,
  });
  await Answer.insertMany(simulateResponses(questions, accuracy).map((r) => ({ ...r, attempt: attempt._id, exam: exam._id, student: student._id })));
  await logAudit({ user: student, action: AUDIT.EXAM_STARTED, entityType: 'ExamAttempt', entityId: attempt._id, details: { exam: exam.title } });
  await finalizeAttempt(attempt._id, 'manual', { user: student, ip: 'seed' });
  await ExamAttempt.updateOne({ _id: attempt._id }, { submittedAt: new Date(startedAt.getTime() + minutesUsed * 60000), submissionType: 'manual' });
}

async function main() {
  await connectDB();
  await Promise.all([User, Class, Question, Exam, ExamQuestion, ExamAssignment, ExamAttempt, Answer, AuditLog].map((m) => m.deleteMany({})));

  const admin = await User.create({ ...DEMO.admin, role: 'admin' });
  const [t1, t2] = await Promise.all(DEMO.teachers.map((t) => User.create({ ...t, role: 'teacher' })));
  const students = [];
  for (const [name, email, rollNumber] of DEMO.students) students.push(await User.create({ name, email, rollNumber, password: DEMO.studentPassword, role: 'student' }));

  const cseA = await Class.create({ name: 'CSE-A (2024)', description: 'Computer Science, Section A', students: students.slice(0, 3).map((s) => s._id), createdBy: admin._id });
  const cseB = await Class.create({ name: 'CSE-B (2024)', description: 'Computer Science, Section B', students: students.slice(3).map((s) => s._id), createdBy: admin._id });

  const csq = await Question.insertMany(csQuestions.map((q) => ({ ...q, createdBy: t1._id })));
  const mq = await Question.insertMany(mathQuestions.map((q) => ({ ...q, createdBy: t2._id })));
  const bySubject = (list, subject) => list.filter((q) => q.subject === subject);

  const dbExam = await createExam({
    teacher: t1, title: 'Database Systems Mid-Term', subject: DB, duration: 30,
    description: 'Covers normalization, SQL, keys and transactions.',
    instructions: 'Answer all questions. Each question carries the marks shown. There is no negative marking.',
    questions: bySubject(csq, DB), classes: [cseA, cseB],
    startDate: new Date(now - 14 * DAY), endDate: new Date(now - 10 * DAY), resultRelease: 'immediate',
  });
  const accuracies = [0.92, 0.78, 0.62, 0.5, 0.35, 0.8];
  for (let i = 0; i < students.length; i += 1) {
    await seedAttempt(dbExam, students[i], bySubject(csq, DB), accuracies[i], new Date(now - 13 * DAY + i * 3600000), 14 + i * 2);
  }

  const osExam = await createExam({
    teacher: t1, title: 'Operating Systems Quiz', subject: OS, duration: 45,
    description: 'Scheduling, deadlocks, memory management and processes.',
    instructions: 'This quiz has MCQ, True/False and short-answer questions. Wrong objective answers carry a 25% negative mark. Short answers are graded by your teacher.',
    questions: bySubject(csq, OS), classes: [cseA, cseB], negative: true,
    startDate: new Date(now - DAY), endDate: new Date(now + 30 * DAY), resultRelease: 'after_end',
  });
  await seedAttempt(osExam, students[2], bySubject(csq, OS), 0.7, new Date(now - 4 * 3600000), 31);
  await seedAttempt(osExam, students[3], bySubject(csq, OS), 0.55, new Date(now - 3 * 3600000), 38);

  await createExam({
    teacher: t1, title: 'Computer Networks Final', subject: NET, duration: 40,
    description: 'Layered models and core protocols.', instructions: 'Read each question carefully before answering.',
    questions: bySubject(csq, NET), classes: [cseA],
    startDate: new Date(now + 7 * DAY), endDate: new Date(now + 8 * DAY), resultRelease: 'manual',
  });

  await createExam({
    teacher: t2, title: 'Discrete Mathematics Practice Test', subject: MATH, duration: 20,
    description: 'Draft exam, not yet published.', instructions: 'Practice test.',
    questions: mq, classes: [cseB], startDate: new Date(now + 2 * DAY), endDate: new Date(now + 9 * DAY),
    resultRelease: 'immediate', published: false,
  });

  console.log('\nSeed complete. Demo accounts:');
  console.log(`  Admin   : ${DEMO.admin.email} / ${DEMO.admin.password}`);
  console.log(`  Teacher : ${DEMO.teachers[0].email} / ${DEMO.teachers[0].password}  (also teacher2@exam.com)`);
  console.log(`  Student : student1@exam.com / ${DEMO.studentPassword}  (student1..student6)`);
  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error('Seed failed:', err);
  await mongoose.disconnect();
  process.exit(1);
});
