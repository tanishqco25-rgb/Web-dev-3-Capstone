import Exam from '../models/Exam.js';
import ExamQuestion from '../models/ExamQuestion.js';
import ExamAssignment from '../models/ExamAssignment.js';
import ExamAttempt from '../models/ExamAttempt.js';
import Class from '../models/Class.js';
import Answer from '../models/Answer.js';
import env from '../config/env.js';
import AppError from '../utils/AppError.js';
import { ATTEMPT_STATUS, AUDIT } from '../utils/constants.js';
import { logAudit } from './audit.service.js';
import { evaluateAttempt } from './evaluation.service.js';

const graceMs = () => env.SUBMIT_GRACE_SECONDS * 1000;

/** The server decides the deadline: start + duration, capped at the exam window end. */
export const computeDeadline = (exam, startedAt) =>
  new Date(Math.min(startedAt.getTime() + exam.duration * 60000, new Date(exam.endDate).getTime()));

export async function studentClassIds(studentId) {
  return Class.find({ students: studentId }).distinct('_id');
}

/** Returns the exam only if it is published and assigned to one of the student's classes. */
export async function getAssignedExam(examId, studentId) {
  const exam = await Exam.findById(examId);
  if (!exam || !exam.isPublished) throw new AppError('Examination not found', 404);
  const classIds = await studentClassIds(studentId);
  const assigned = await ExamAssignment.exists({ exam: exam._id, class: { $in: classIds } });
  if (!assigned) throw new AppError('This examination is not assigned to you', 403);
  return exam;
}

/** Questions as seen by a student: never includes correct answers or explanations. */
export async function getExamPaper(examId) {
  const rows = await ExamQuestion.find({ exam: examId })
    .sort('order')
    .populate('question', 'type text options subject topic difficulty')
    .lean();
  return rows.map((r) => ({
    questionId: r.question._id,
    order: r.order,
    marks: r.marks,
    type: r.question.type,
    text: r.question.text,
    options: r.question.options,
    subject: r.question.subject,
    topic: r.question.topic,
  }));
}

export async function attemptPayload(attempt, exam) {
  const [questions, answers] = await Promise.all([
    getExamPaper(exam._id),
    Answer.find({ attempt: attempt._id }).select('question response markedForReview').lean(),
  ]);
  const saved = {};
  for (const a of answers) saved[a.question] = { response: a.response, markedForReview: a.markedForReview };
  return {
    attempt: {
      id: attempt._id,
      status: attempt.status,
      startedAt: attempt.startedAt,
      deadline: attempt.deadline,
      attemptNumber: attempt.attemptNumber,
    },
    exam: {
      id: exam._id,
      title: exam.title,
      subject: exam.subject,
      duration: exam.duration,
      instructions: exam.instructions,
      totalMarks: attempt.totalMarks,
      negativeMarking: exam.negativeMarking,
    },
    questions,
    answers: saved,
    serverTime: new Date(),
  };
}

export async function startAttempt(exam, student, req) {
  const now = new Date();
  if (now < exam.startDate) throw new AppError('This examination has not started yet', 403);
  if (now > exam.endDate) throw new AppError('This examination has ended', 403);

  // Resume an attempt that is still running
  const running = await ExamAttempt.findOne({ exam: exam._id, student: student._id, status: ATTEMPT_STATUS.IN_PROGRESS });
  if (running) {
    if (now.getTime() <= running.deadline.getTime() + graceMs()) return running;
    await finalizeAttempt(running._id, 'auto', req);
  }

  const used = await ExamAttempt.countDocuments({ exam: exam._id, student: student._id });
  if (used >= exam.maxAttempts) throw new AppError('You have used all attempts for this examination', 409);

  const totalAgg = await ExamQuestion.aggregate([{ $match: { exam: exam._id } }, { $group: { _id: null, total: { $sum: '$marks' } } }]);
  const totalMarks = totalAgg[0]?.total ?? 0;
  if (totalMarks === 0) throw new AppError('This examination has no questions', 409);

  try {
    const attempt = await ExamAttempt.create({
      exam: exam._id,
      student: student._id,
      attemptNumber: used + 1,
      startedAt: now,
      deadline: computeDeadline(exam, now),
      totalMarks,
    });
    await logAudit({ req, user: student, action: AUDIT.EXAM_STARTED, entityType: 'ExamAttempt', entityId: attempt._id, details: { exam: exam.title } });
    return attempt;
  } catch (err) {
    if (err.code === 11000) {
      // Two simultaneous start requests: the unique index let only one through
      const again = await ExamAttempt.findOne({ exam: exam._id, student: student._id, status: ATTEMPT_STATUS.IN_PROGRESS });
      if (again) return again;
      throw new AppError('You have used all attempts for this examination', 409);
    }
    throw err;
  }
}

/** Atomically closes an attempt (only once) and evaluates it. */
export async function finalizeAttempt(attemptId, type, req) {
  const current = await ExamAttempt.findById(attemptId);
  if (!current || current.status !== ATTEMPT_STATUS.IN_PROGRESS) return current;

  const now = new Date();
  const submittedAt = type === 'auto' ? new Date(Math.min(now.getTime(), current.deadline.getTime())) : now;
  const attempt = await ExamAttempt.findOneAndUpdate(
    { _id: attemptId, status: ATTEMPT_STATUS.IN_PROGRESS },
    { $set: { status: ATTEMPT_STATUS.SUBMITTED, submittedAt, submissionType: type, evaluationStatus: 'pending' } },
    { new: true }
  );
  if (!attempt) return ExamAttempt.findById(attemptId); // someone else finalized it first

  const evaluated = await evaluateAttempt(attempt);
  const exam = await Exam.findById(attempt.exam).select('title').lean();
  await logAudit({
    req,
    user: req?.user,
    action: type === 'auto' ? AUDIT.EXAM_AUTO_SUBMITTED : AUDIT.EXAM_SUBMITTED,
    entityType: 'ExamAttempt',
    entityId: attempt._id,
    details: { exam: exam?.title, student: String(attempt.student), obtainedMarks: evaluated.obtainedMarks },
  });
  return evaluated;
}

/** Applies answers sent with the final submit request, only while still inside deadline + grace. */
export async function applyFinalAnswers(attempt, answers) {
  if (!answers.length) return;
  const allowed = new Set((await ExamQuestion.find({ exam: attempt.exam }).select('question').lean()).map((e) => String(e.question)));
  const ops = answers
    .filter((a) => allowed.has(a.questionId))
    .map((a) => ({
      updateOne: {
        filter: { attempt: attempt._id, question: a.questionId },
        update: {
          $set: { response: a.response, markedForReview: a.markedForReview },
          $setOnInsert: { exam: attempt.exam, student: attempt.student },
        },
        upsert: true,
      },
    }));
  if (ops.length) await Answer.bulkWrite(ops);
}

export const withinGrace = (attempt, now = new Date()) => now.getTime() <= attempt.deadline.getTime() + graceMs();

/** Background job: auto-submits every attempt whose deadline (plus grace) has passed. */
export async function sweepExpiredAttempts() {
  const cutoff = new Date(Date.now() - graceMs());
  const expired = await ExamAttempt.find({ status: ATTEMPT_STATUS.IN_PROGRESS, deadline: { $lte: cutoff } }).select('_id').limit(200).lean();
  for (const a of expired) {
    try {
      await finalizeAttempt(a._id, 'auto', null);
    } catch (err) {
      console.error('[sweeper] failed to finalize attempt', a._id, err.message);
    }
  }
  return expired.length;
}

export function startSweeper() {
  const timer = setInterval(() => sweepExpiredAttempts().catch((e) => console.error('[sweeper]', e.message)), env.SWEEP_INTERVAL_SECONDS * 1000);
  timer.unref();
  return timer;
}
