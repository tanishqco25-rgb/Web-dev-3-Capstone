import Exam from '../models/Exam.js';
import ExamAssignment from '../models/ExamAssignment.js';
import ExamAttempt from '../models/ExamAttempt.js';
import ExamQuestion from '../models/ExamQuestion.js';
import Answer from '../models/Answer.js';
import AppError from '../utils/AppError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { ATTEMPT_STATUS } from '../utils/constants.js';
import {
  applyFinalAnswers, attemptPayload, finalizeAttempt, getAssignedExam, startAttempt, studentClassIds, withinGrace,
} from '../services/attempt.service.js';
import { canViewResult, examPhase } from '../services/result.service.js';
import { subjectWise } from '../services/analytics.service.js';
import { round2, toCsv } from '../utils/helpers.js';

const examCard = (exam, attempts, now) => {
  const mine = attempts.filter((a) => String(a.exam) === String(exam._id));
  const running = mine.find((a) => a.status === ATTEMPT_STATUS.IN_PROGRESS && a.deadline > now);
  const phase = examPhase(exam, now);
  return {
    id: exam._id,
    title: exam.title,
    subject: exam.subject,
    description: exam.description,
    duration: exam.duration,
    startDate: exam.startDate,
    endDate: exam.endDate,
    totalMarks: exam.totalMarks,
    maxAttempts: exam.maxAttempts,
    negativeMarking: exam.negativeMarking,
    phase,
    attemptsUsed: mine.length,
    inProgressAttemptId: running?._id ?? null,
    canStart: Boolean(running) || (phase === 'live' && mine.length < exam.maxAttempts),
  };
};

export const listMyExams = asyncHandler(async (req, res) => {
  const classIds = await studentClassIds(req.user._id);
  const examIds = await ExamAssignment.find({ class: { $in: classIds } }).distinct('exam');
  const exams = await Exam.find({ _id: { $in: examIds }, isPublished: true }).sort('startDate').lean();
  const attempts = await ExamAttempt.find({ student: req.user._id, exam: { $in: exams.map((e) => e._id) } }).lean();
  const now = new Date();
  res.json({ success: true, data: exams.map((e) => examCard(e, attempts, now)) });
});

export const getMyExam = asyncHandler(async (req, res) => {
  const exam = await getAssignedExam(req.params.id, req.user._id);
  const attempts = await ExamAttempt.find({ student: req.user._id, exam: exam._id }).lean();
  const questionCount = await ExamQuestion.countDocuments({ exam: exam._id });
  res.json({ success: true, data: { ...examCard(exam.toObject(), attempts, new Date()), instructions: exam.instructions, questionCount } });
});

export const start = asyncHandler(async (req, res) => {
  const exam = await getAssignedExam(req.params.id, req.user._id);
  const attempt = await startAttempt(exam, req.user, req);
  res.status(201).json({ success: true, ...(await attemptPayload(attempt, exam)) });
});

async function ownAttempt(id, user) {
  const attempt = await ExamAttempt.findById(id);
  if (!attempt) throw new AppError('Attempt not found', 404);
  if (String(attempt.student) !== String(user._id)) throw new AppError('You cannot access another student\'s attempt', 403);
  return attempt;
}

export const getAttempt = asyncHandler(async (req, res) => {
  let attempt = await ownAttempt(req.params.id, req.user);
  if (attempt.status === ATTEMPT_STATUS.IN_PROGRESS && !withinGrace(attempt)) {
    attempt = await finalizeAttempt(attempt._id, 'auto', req);
  }
  if (attempt.status !== ATTEMPT_STATUS.IN_PROGRESS) {
    return res.json({ success: true, finished: true, attempt: { id: attempt._id, status: attempt.status, submissionType: attempt.submissionType } });
  }
  const exam = await Exam.findById(attempt.exam);
  res.json({ success: true, finished: false, ...(await attemptPayload(attempt, exam)) });
});

export const saveAnswer = asyncHandler(async (req, res) => {
  const attempt = await ownAttempt(req.params.id, req.user);
  if (attempt.status !== ATTEMPT_STATUS.IN_PROGRESS) throw Object.assign(new AppError('This attempt has already been submitted', 409), { code: 'SUBMITTED' });
  if (new Date() > attempt.deadline) throw Object.assign(new AppError('Time is up. Your attempt will be submitted automatically.', 409), { code: 'EXPIRED' });

  const eq = await ExamQuestion.findOne({ exam: attempt.exam, question: req.params.questionId }).populate('question', 'type options');
  if (!eq) throw new AppError('Question is not part of this examination', 404);

  const { response, markedForReview } = req.body;
  const q = eq.question;
  if (response !== '') {
    if (q.type === 'mcq' && !(/^\d+$/.test(response) && Number(response) < q.options.length)) throw new AppError('Invalid option', 400);
    if (q.type === 'truefalse' && !['true', 'false'].includes(response)) throw new AppError('Answer must be true or false', 400);
  }

  await Answer.updateOne(
    { attempt: attempt._id, question: q._id },
    { $set: { response, markedForReview }, $setOnInsert: { exam: attempt.exam, student: attempt.student } },
    { upsert: true }
  );
  res.json({ success: true, savedAt: new Date(), deadline: attempt.deadline });
});

export const submit = asyncHandler(async (req, res) => {
  let attempt = await ownAttempt(req.params.id, req.user);
  if (attempt.status === ATTEMPT_STATUS.IN_PROGRESS) {
    const now = new Date();
    if (withinGrace(attempt, now)) await applyFinalAnswers(attempt, req.body.answers);
    attempt = await finalizeAttempt(attempt._id, now > attempt.deadline ? 'auto' : 'manual', req);
  }
  res.json({
    success: true,
    attempt: { id: attempt._id, status: attempt.status, submissionType: attempt.submissionType, submittedAt: attempt.submittedAt },
  });
});

const resultRow = (attempt, exam, now) => {
  const visible = canViewResult(attempt, exam, now);
  return {
    attemptId: attempt._id,
    examId: exam._id,
    title: exam.title,
    subject: exam.subject,
    attemptNumber: attempt.attemptNumber,
    status: attempt.status,
    submissionType: attempt.submissionType,
    submittedAt: attempt.submittedAt,
    resultVisible: visible,
    resultNote: visible ? null : attempt.status !== ATTEMPT_STATUS.EVALUATED ? 'Awaiting evaluation' : exam.resultRelease === 'manual' ? 'Awaiting release by teacher' : 'Results are released after the exam ends',
    ...(visible ? { obtainedMarks: attempt.obtainedMarks, totalMarks: attempt.totalMarks, percentage: attempt.percentage, passed: attempt.percentage >= exam.passingPercentage } : {}),
  };
};

export const myResults = asyncHandler(async (req, res) => {
  const attempts = await ExamAttempt.find({ student: req.user._id, status: { $ne: ATTEMPT_STATUS.IN_PROGRESS } }).sort('-submittedAt').populate('exam').lean();
  const now = new Date();
  res.json({ success: true, data: attempts.filter((a) => a.exam).map((a) => resultRow(a, a.exam, now)) });
});

export const myResultDetail = asyncHandler(async (req, res) => {
  const attempt = await ownAttempt(req.params.id, req.user);
  const exam = await Exam.findById(attempt.exam).lean();
  const summary = resultRow(attempt.toObject(), exam, new Date());
  if (!summary.resultVisible) return res.json({ success: true, data: { ...summary, questions: [] } });

  const [eqs, answers] = await Promise.all([
    ExamQuestion.find({ exam: exam._id }).sort('order').populate('question').lean(),
    Answer.find({ attempt: attempt._id }).lean(),
  ]);
  const byQ = new Map(answers.map((a) => [String(a.question), a]));
  const questions = eqs.map((eq, i) => {
    const a = byQ.get(String(eq.question._id));
    return {
      number: i + 1,
      text: eq.question.text,
      type: eq.question.type,
      options: eq.question.options,
      subject: eq.question.subject,
      maxMarks: eq.marks,
      response: a?.response ?? '',
      answered: a?.answered ?? false,
      marksAwarded: a?.marksAwarded ?? 0,
      isCorrect: a?.isCorrect ?? false,
      feedback: a?.feedback ?? '',
      // Correct answers are only revealed once the result is released
      ...(exam.showCorrectAnswers ? { correctAnswer: eq.question.correctAnswer, explanation: eq.question.explanation } : {}),
    };
  });
  res.json({ success: true, data: { ...summary, passingPercentage: exam.passingPercentage, questions } });
});

async function visibleAttempts(studentId) {
  const attempts = await ExamAttempt.find({ student: studentId, status: ATTEMPT_STATUS.EVALUATED }).sort('submittedAt').populate('exam').lean();
  const now = new Date();
  return attempts.filter((a) => a.exam && canViewResult(a, a.exam, now));
}

export const myAnalytics = asyncHandler(async (req, res) => {
  const visible = await visibleAttempts(req.user._id);
  const examWise = visible.map((a) => ({
    attemptId: a._id, title: a.exam.title, subject: a.exam.subject, submittedAt: a.submittedAt,
    obtained: a.obtainedMarks, total: a.totalMarks, percentage: a.percentage,
  }));
  const pcts = examWise.map((e) => e.percentage);
  const pending = await ExamAttempt.countDocuments({ student: req.user._id, status: ATTEMPT_STATUS.SUBMITTED });
  res.json({
    success: true,
    summary: {
      examsCompleted: examWise.length,
      awaitingResults: pending,
      averagePercentage: pcts.length ? round2(pcts.reduce((a, b) => a + b, 0) / pcts.length) : 0,
      best: pcts.length ? Math.max(...pcts) : 0,
      lowest: pcts.length ? Math.min(...pcts) : 0,
    },
    examWise,
    subjectWise: await subjectWise(req.user._id, visible.map((a) => a._id)),
  });
});

export const myReportCsv = asyncHandler(async (req, res) => {
  const visible = await visibleAttempts(req.user._id);
  const csv = toCsv(visible, [
    { label: 'Examination', value: (a) => a.exam.title },
    { label: 'Subject', value: (a) => a.exam.subject },
    { label: 'Submitted At', value: (a) => a.submittedAt },
    { label: 'Obtained Marks', value: (a) => a.obtainedMarks },
    { label: 'Total Marks', value: (a) => a.totalMarks },
    { label: 'Percentage', value: (a) => a.percentage },
    { label: 'Result', value: (a) => (a.percentage >= a.exam.passingPercentage ? 'Pass' : 'Fail') },
  ]);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="my-results.csv"');
  res.send(csv);
});
