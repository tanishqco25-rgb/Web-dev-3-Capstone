import Exam from '../models/Exam.js';
import ExamQuestion from '../models/ExamQuestion.js';
import ExamAssignment from '../models/ExamAssignment.js';
import ExamAttempt from '../models/ExamAttempt.js';
import Question from '../models/Question.js';
import Class from '../models/Class.js';
import Answer from '../models/Answer.js';
import AppError from '../utils/AppError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { assertOwnerOrAdmin, isAdmin } from '../utils/access.js';
import { AUDIT } from '../utils/constants.js';
import { escapeRegex, round2 } from '../utils/helpers.js';
import { logAudit } from '../services/audit.service.js';
import { examStatus } from '../services/result.service.js';

const sumMarks = (qs) => round2(qs.reduce((s, q) => s + q.marks, 0));

async function validateQuestions(questions, user) {
  const ids = questions.map((q) => q.question);
  if (new Set(ids).size !== ids.length) throw new AppError('The same question was added twice', 400);
  const filter = { _id: { $in: ids }, ...(isAdmin(user) ? {} : { createdBy: user._id }) };
  const count = await Question.countDocuments(filter);
  if (count !== ids.length) throw new AppError('One or more selected questions do not exist or are not yours', 400);
}

async function validateClasses(classes) {
  if (new Set(classes).size !== classes.length) throw new AppError('The same class was selected twice', 400);
  if (classes.length && (await Class.countDocuments({ _id: { $in: classes } })) !== classes.length) {
    throw new AppError('One or more selected classes do not exist', 400);
  }
}

const writeQuestions = async (examId, questions) => {
  await ExamQuestion.deleteMany({ exam: examId });
  await ExamQuestion.insertMany(questions.map((q, i) => ({ exam: examId, question: q.question, marks: q.marks, order: i })));
};
const writeClasses = async (examId, classes, user) => {
  await ExamAssignment.deleteMany({ exam: examId });
  if (classes.length) await ExamAssignment.insertMany(classes.map((c) => ({ exam: examId, class: c, assignedBy: user._id })));
};

export const createExam = asyncHandler(async (req, res) => {
  const { questions, classes, ...data } = req.body;
  await validateQuestions(questions, req.user);
  await validateClasses(classes);
  const exam = await Exam.create({ ...data, totalMarks: sumMarks(questions), createdBy: req.user._id });
  await writeQuestions(exam._id, questions);
  await writeClasses(exam._id, classes, req.user);
  await logAudit({ req, action: AUDIT.EXAM_CREATED, entityType: 'Exam', entityId: exam._id, details: { title: exam.title } });
  res.status(201).json({ success: true, data: exam });
});

export const listExams = asyncHandler(async (req, res) => {
  const filter = isAdmin(req.user) ? {} : { createdBy: req.user._id };
  if (req.query.search) filter.title = new RegExp(escapeRegex(String(req.query.search).slice(0, 80)), 'i');
  const exams = await Exam.find(filter).sort('-createdAt').populate('createdBy', 'name').lean();
  const ids = exams.map((e) => e._id);
  const [attemptCounts, questionCounts, classCounts] = await Promise.all([
    ExamAttempt.aggregate([{ $match: { exam: { $in: ids } } }, { $group: { _id: '$exam', n: { $sum: 1 } } }]),
    ExamQuestion.aggregate([{ $match: { exam: { $in: ids } } }, { $group: { _id: '$exam', n: { $sum: 1 } } }]),
    ExamAssignment.aggregate([{ $match: { exam: { $in: ids } } }, { $group: { _id: '$exam', n: { $sum: 1 } } }]),
  ]);
  const toMap = (rows) => new Map(rows.map((r) => [String(r._id), r.n]));
  const [a, q, c] = [toMap(attemptCounts), toMap(questionCounts), toMap(classCounts)];
  const now = new Date();
  res.json({
    success: true,
    data: exams.map((e) => ({
      ...e,
      status: examStatus(e, now),
      attemptCount: a.get(String(e._id)) ?? 0,
      questionCount: q.get(String(e._id)) ?? 0,
      classCount: c.get(String(e._id)) ?? 0,
    })),
  });
});

export const getExam = asyncHandler(async (req, res) => {
  const exam = await Exam.findById(req.params.id).lean();
  assertOwnerOrAdmin(exam, req.user, 'examination');
  const [questions, assignments, attemptCount] = await Promise.all([
    ExamQuestion.find({ exam: exam._id }).sort('order').populate('question').lean(),
    ExamAssignment.find({ exam: exam._id }).populate('class', 'name').lean(),
    ExamAttempt.countDocuments({ exam: exam._id }),
  ]);
  res.json({
    success: true,
    data: {
      ...exam,
      status: examStatus(exam),
      attemptCount,
      questions: questions.map((r) => ({ question: r.question, marks: r.marks, order: r.order })),
      classes: assignments.map((a) => a.class).filter(Boolean),
    },
  });
});

export const updateExam = asyncHandler(async (req, res) => {
  const exam = await Exam.findById(req.params.id);
  assertOwnerOrAdmin(exam, req.user, 'examination');
  const { questions, classes, ...data } = req.body;

  const hasAttempts = await ExamAttempt.exists({ exam: exam._id });
  if (hasAttempts && (questions || data.duration !== undefined || data.negativeMarking !== undefined)) {
    throw new AppError('Questions, duration and negative marking cannot change after students have attempted this examination', 409);
  }

  const start = data.startDate ?? exam.startDate;
  const end = data.endDate ?? exam.endDate;
  if (end <= start) throw new AppError('End date must be after the start date', 400);

  if (questions) {
    await validateQuestions(questions, req.user);
    await writeQuestions(exam._id, questions);
    exam.totalMarks = sumMarks(questions);
  }
  if (classes) {
    await validateClasses(classes);
    await writeClasses(exam._id, classes, req.user);
  }
  exam.set(data);
  await exam.save();
  await logAudit({ req, action: AUDIT.EXAM_UPDATED, entityType: 'Exam', entityId: exam._id, details: { title: exam.title } });
  res.json({ success: true, data: exam });
});

export const deleteExam = asyncHandler(async (req, res) => {
  const exam = await Exam.findById(req.params.id);
  assertOwnerOrAdmin(exam, req.user, 'examination');
  if (await ExamAttempt.exists({ exam: exam._id })) {
    throw new AppError('Students have attempted this examination, so it cannot be deleted. Unpublish it instead.', 409);
  }
  await Promise.all([ExamQuestion.deleteMany({ exam: exam._id }), ExamAssignment.deleteMany({ exam: exam._id }), Answer.deleteMany({ exam: exam._id })]);
  await exam.deleteOne();
  await logAudit({ req, action: AUDIT.EXAM_DELETED, entityType: 'Exam', entityId: exam._id, details: { title: exam.title } });
  res.json({ success: true, message: 'Examination deleted' });
});

export const setPublished = asyncHandler(async (req, res) => {
  const exam = await Exam.findById(req.params.id);
  assertOwnerOrAdmin(exam, req.user, 'examination');
  const { publish } = req.body;

  if (publish) {
    const [qCount, cCount] = await Promise.all([ExamQuestion.countDocuments({ exam: exam._id }), ExamAssignment.countDocuments({ exam: exam._id })]);
    if (!qCount) throw new AppError('Add at least one question before publishing', 400);
    if (!cCount) throw new AppError('Assign the examination to at least one class before publishing', 400);
    if (exam.endDate <= new Date()) throw new AppError('The end date has already passed', 400);
  } else if (await ExamAttempt.exists({ exam: exam._id, status: 'in_progress' })) {
    throw new AppError('Students are currently taking this examination, so it cannot be unpublished now', 409);
  }

  exam.isPublished = publish;
  await exam.save();
  await logAudit({ req, action: publish ? AUDIT.EXAM_PUBLISHED : AUDIT.EXAM_UNPUBLISHED, entityType: 'Exam', entityId: exam._id, details: { title: exam.title } });
  res.json({ success: true, data: exam });
});

export const releaseResults = asyncHandler(async (req, res) => {
  const exam = await Exam.findById(req.params.id);
  assertOwnerOrAdmin(exam, req.user, 'examination');
  exam.resultsReleased = req.body.publish;
  await exam.save();
  await logAudit({ req, action: AUDIT.RESULTS_RELEASED, entityType: 'Exam', entityId: exam._id, details: { title: exam.title, released: exam.resultsReleased } });
  res.json({ success: true, data: exam });
});

export const examAttempts = asyncHandler(async (req, res) => {
  const exam = await Exam.findById(req.params.id).lean();
  assertOwnerOrAdmin(exam, req.user, 'examination');
  const data = await ExamAttempt.find({ exam: exam._id }).sort('-startedAt').populate('student', 'name email rollNumber').lean();
  res.json({ success: true, data });
});
