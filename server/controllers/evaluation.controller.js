import Exam from '../models/Exam.js';
import ExamAttempt from '../models/ExamAttempt.js';
import ExamQuestion from '../models/ExamQuestion.js';
import Answer from '../models/Answer.js';
import AppError from '../utils/AppError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { assertOwnerOrAdmin, isAdmin } from '../utils/access.js';
import { AUDIT } from '../utils/constants.js';
import { logAudit } from '../services/audit.service.js';
import { recalcAttempt } from '../services/evaluation.service.js';

export const pendingEvaluations = asyncHandler(async (req, res) => {
  const exams = await Exam.find(isAdmin(req.user) ? {} : { createdBy: req.user._id }).select('title').lean();
  const examMap = new Map(exams.map((e) => [String(e._id), e.title]));
  const attempts = await ExamAttempt.find({ exam: { $in: exams.map((e) => e._id) }, status: 'submitted' })
    .sort('submittedAt')
    .populate('student', 'name email rollNumber')
    .lean();
  const counts = await Answer.aggregate([
    { $match: { attempt: { $in: attempts.map((a) => a._id) }, needsManualGrading: true, marksAwarded: null } },
    { $group: { _id: '$attempt', n: { $sum: 1 } } },
  ]);
  const countMap = new Map(counts.map((c) => [String(c._id), c.n]));
  res.json({
    success: true,
    data: attempts.map((a) => ({
      attemptId: a._id,
      examId: a.exam,
      examTitle: examMap.get(String(a.exam)),
      student: a.student,
      submittedAt: a.submittedAt,
      pendingAnswers: countMap.get(String(a._id)) ?? 0,
    })),
  });
});

export const getAttemptForEvaluation = asyncHandler(async (req, res) => {
  const attempt = await ExamAttempt.findById(req.params.attemptId).populate('student', 'name email rollNumber').lean();
  if (!attempt) throw new AppError('Attempt not found', 404);
  const exam = await Exam.findById(attempt.exam).lean();
  assertOwnerOrAdmin(exam, req.user, 'examination');
  if (attempt.status === 'in_progress') throw new AppError('This attempt is still in progress', 409);

  const [eqs, answers] = await Promise.all([
    ExamQuestion.find({ exam: exam._id }).sort('order').populate('question').lean(),
    Answer.find({ attempt: attempt._id }).lean(),
  ]);
  const byQ = new Map(answers.map((a) => [String(a.question), a]));
  res.json({
    success: true,
    attempt,
    exam: { id: exam._id, title: exam.title, totalMarks: exam.totalMarks },
    answers: eqs.map((eq, i) => {
      const a = byQ.get(String(eq.question._id));
      return {
        number: i + 1,
        answerId: a?._id,
        question: { text: eq.question.text, type: eq.question.type, options: eq.question.options, correctAnswer: eq.question.correctAnswer },
        maxMarks: eq.marks,
        response: a?.response ?? '',
        answered: a?.answered ?? false,
        isCorrect: a?.isCorrect ?? null,
        marksAwarded: a?.marksAwarded ?? null,
        needsManualGrading: a?.needsManualGrading ?? false,
        feedback: a?.feedback ?? '',
      };
    }),
  });
});

export const gradeAnswer = asyncHandler(async (req, res) => {
  const answer = await Answer.findById(req.params.answerId);
  if (!answer) throw new AppError('Answer not found', 404);
  const exam = await Exam.findById(answer.exam).lean();
  assertOwnerOrAdmin(exam, req.user, 'examination');
  const attempt = await ExamAttempt.findById(answer.attempt);
  if (!attempt || attempt.status === 'in_progress') throw new AppError('This attempt is not ready for evaluation', 409);
  if (!answer.needsManualGrading) throw new AppError('This answer is graded automatically', 400);

  const { marksAwarded, feedback } = req.body;
  if (marksAwarded > answer.maxMarks) throw new AppError(`Marks cannot exceed ${answer.maxMarks}`, 400);

  answer.marksAwarded = marksAwarded;
  answer.isCorrect = marksAwarded >= answer.maxMarks;
  answer.feedback = feedback;
  answer.gradedBy = req.user._id;
  answer.gradedAt = new Date();
  await answer.save();

  const updated = await recalcAttempt(attempt._id);
  await logAudit({
    req, action: AUDIT.MANUAL_EVALUATION, entityType: 'Answer', entityId: answer._id,
    details: { exam: exam.title, attempt: String(attempt._id), marksAwarded, maxMarks: answer.maxMarks },
  });
  res.json({
    success: true,
    answer: { id: answer._id, marksAwarded: answer.marksAwarded, feedback: answer.feedback },
    attempt: { id: updated._id, status: updated.status, evaluationStatus: updated.evaluationStatus, obtainedMarks: updated.obtainedMarks, percentage: updated.percentage },
  });
});
