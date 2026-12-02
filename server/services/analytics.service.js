import mongoose from 'mongoose';
import Answer from '../models/Answer.js';
import ExamAttempt from '../models/ExamAttempt.js';
import ExamQuestion from '../models/ExamQuestion.js';
import Question from '../models/Question.js';
import { round2 } from '../utils/helpers.js';

const oid = (v) => new mongoose.Types.ObjectId(String(v));

/** Score summary + distribution + question-wise analysis for one exam. Only fully evaluated attempts count. */
export async function examAnalytics(exam) {
  const attempts = await ExamAttempt.find({ exam: exam._id, status: 'evaluated' }).select('obtainedMarks percentage totalMarks').lean();
  const total = attempts.length;
  const marks = attempts.map((a) => a.obtainedMarks);
  const pcts = attempts.map((a) => a.percentage);
  const passed = attempts.filter((a) => a.percentage >= exam.passingPercentage).length;

  const distribution = Array.from({ length: 10 }, (_, i) => ({ range: `${i * 10}-${i === 9 ? 100 : i * 10 + 9}`, count: 0 }));
  for (const p of pcts) distribution[Math.min(Math.floor(p / 10), 9)].count += 1;

  const [pendingEvaluation, inProgress] = await Promise.all([
    ExamAttempt.countDocuments({ exam: exam._id, status: 'submitted' }),
    ExamAttempt.countDocuments({ exam: exam._id, status: 'in_progress' }),
  ]);

  const rows = await Answer.aggregate([
    { $match: { exam: exam._id } },
    {
      $group: {
        _id: '$question',
        responses: { $sum: 1 },
        attempted: { $sum: { $cond: ['$answered', 1, 0] } },
        correct: { $sum: { $cond: [{ $eq: ['$isCorrect', true] }, 1, 0] } },
        avgMarks: { $avg: '$marksAwarded' },
        maxMarks: { $first: '$maxMarks' },
      },
    },
  ]);
  const examQuestions = await ExamQuestion.find({ exam: exam._id }).sort('order').populate('question', 'text type subject topic difficulty').lean();
  const stat = new Map(rows.map((r) => [String(r._id), r]));
  const questionWise = examQuestions.map((eq, i) => {
    const r = stat.get(String(eq.question._id));
    return {
      number: i + 1,
      questionId: eq.question._id,
      text: eq.question.text,
      type: eq.question.type,
      subject: eq.question.subject,
      difficulty: eq.question.difficulty,
      maxMarks: eq.marks,
      attempted: r?.attempted ?? 0,
      correct: r?.correct ?? 0,
      accuracy: r && r.attempted ? round2((r.correct / r.attempted) * 100) : 0,
      avgMarks: r?.avgMarks != null ? round2(r.avgMarks) : 0,
    };
  });

  return {
    exam: { id: exam._id, title: exam.title, subject: exam.subject, totalMarks: exam.totalMarks, passingPercentage: exam.passingPercentage },
    summary: {
      evaluatedAttempts: total,
      pendingEvaluation,
      inProgress,
      averageMarks: total ? round2(marks.reduce((a, b) => a + b, 0) / total) : 0,
      averagePercentage: total ? round2(pcts.reduce((a, b) => a + b, 0) / total) : 0,
      highest: total ? Math.max(...marks) : 0,
      lowest: total ? Math.min(...marks) : 0,
      passRate: total ? round2((passed / total) * 100) : 0,
    },
    distribution,
    questionWise,
  };
}

/** Exam-wise performance for a list of exams (teacher/admin overview). */
export async function examWisePerformance(exams) {
  const ids = exams.map((e) => e._id);
  const rows = await ExamAttempt.aggregate([
    { $match: { exam: { $in: ids } } },
    {
      $group: {
        _id: '$exam',
        attempts: { $sum: 1 },
        evaluated: { $sum: { $cond: [{ $eq: ['$status', 'evaluated'] }, 1, 0] } },
        pending: { $sum: { $cond: [{ $eq: ['$status', 'submitted'] }, 1, 0] } },
        avgPct: { $avg: { $cond: [{ $eq: ['$status', 'evaluated'] }, '$percentage', null] } },
        highest: { $max: { $cond: [{ $eq: ['$status', 'evaluated'] }, '$obtainedMarks', null] } },
        lowest: { $min: { $cond: [{ $eq: ['$status', 'evaluated'] }, '$obtainedMarks', null] } },
      },
    },
  ]);
  const map = new Map(rows.map((r) => [String(r._id), r]));
  return exams.map((e) => {
    const r = map.get(String(e._id));
    return {
      examId: e._id,
      title: e.title,
      subject: e.subject,
      totalMarks: e.totalMarks,
      attempts: r?.attempts ?? 0,
      evaluated: r?.evaluated ?? 0,
      pending: r?.pending ?? 0,
      averagePercentage: r?.avgPct != null ? round2(r.avgPct) : 0,
      highest: r?.highest ?? 0,
      lowest: r?.lowest ?? 0,
    };
  });
}

/** Subject-wise performance (by question subject) for the given visible attempts of one student. */
export async function subjectWise(studentId, attemptIds) {
  if (!attemptIds.length) return [];
  const rows = await Answer.aggregate([
    { $match: { student: oid(studentId), attempt: { $in: attemptIds.map(oid) } } },
    {
      $group: {
        _id: '$subject',
        obtained: { $sum: { $ifNull: ['$marksAwarded', 0] } },
        total: { $sum: '$maxMarks' },
        questions: { $sum: 1 },
        correct: { $sum: { $cond: [{ $eq: ['$isCorrect', true] }, 1, 0] } },
      },
    },
    { $sort: { _id: 1 } },
  ]);
  return rows.map((r) => ({
    subject: r._id || 'General',
    obtained: round2(Math.max(r.obtained, 0)),
    total: r.total,
    percentage: r.total ? round2((Math.max(r.obtained, 0) / r.total) * 100) : 0,
    questions: r.questions,
    correct: r.correct,
  }));
}

export async function countQuestionsUsed(questionId) {
  return ExamQuestion.countDocuments({ question: questionId });
}

export async function distinctMeta(filter) {
  const [subjects, topics] = await Promise.all([Question.distinct('subject', filter), Question.distinct('topic', filter)]);
  return { subjects: subjects.sort(), topics: topics.sort() };
}
