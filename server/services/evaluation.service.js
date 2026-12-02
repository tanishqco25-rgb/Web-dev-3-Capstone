import Exam from '../models/Exam.js';
import ExamQuestion from '../models/ExamQuestion.js';
import ExamAttempt from '../models/ExamAttempt.js';
import Answer from '../models/Answer.js';
import { ATTEMPT_STATUS } from '../utils/constants.js';
import { round2 } from '../utils/helpers.js';

/**
 * Scores MCQ and True/False answers, creates an Answer row for every exam question,
 * and flags answered short-answer questions for manual grading.
 */
export async function evaluateAttempt(attempt) {
  const exam = await Exam.findById(attempt.exam).lean();
  const examQuestions = await ExamQuestion.find({ exam: exam._id }).populate('question').lean();
  const existing = await Answer.find({ attempt: attempt._id }).lean();
  const byQuestion = new Map(existing.map((a) => [String(a.question), a]));
  const penalty = exam.negativeMarking?.enabled ? exam.negativeMarking.penaltyPercent / 100 : 0;

  const ops = examQuestions.map((eq) => {
    const q = eq.question;
    const prev = byQuestion.get(String(q._id));
    const response = (prev?.response ?? '').trim();
    const answered = response !== '';
    let marksAwarded = null;
    let isCorrect = null;
    let needsManualGrading = false;

    if (q.type === 'short') {
      if (!answered) {
        marksAwarded = 0;
        isCorrect = false;
      } else {
        needsManualGrading = true;
      }
    } else if (!answered) {
      marksAwarded = 0;
      isCorrect = false;
    } else {
      isCorrect = response === String(q.correctAnswer);
      marksAwarded = isCorrect ? eq.marks : -round2(eq.marks * penalty);
    }

    return {
      updateOne: {
        filter: { attempt: attempt._id, question: q._id },
        update: {
          $set: {
            exam: exam._id,
            student: attempt.student,
            type: q.type,
            subject: q.subject,
            topic: q.topic,
            maxMarks: eq.marks,
            answered,
            isCorrect,
            marksAwarded,
            needsManualGrading,
          },
          $setOnInsert: { response: '', markedForReview: false },
        },
        upsert: true,
      },
    };
  });

  if (ops.length) await Answer.bulkWrite(ops);
  return recalcAttempt(attempt._id);
}

/** Recomputes totals and evaluation status from the stored answer marks. */
export async function recalcAttempt(attemptId) {
  const attempt = await ExamAttempt.findById(attemptId);
  if (!attempt || attempt.status === ATTEMPT_STATUS.IN_PROGRESS) return attempt;

  const answers = await Answer.find({ attempt: attemptId }).select('marksAwarded needsManualGrading').lean();
  const obtained = answers.reduce((sum, a) => sum + (a.marksAwarded ?? 0), 0);
  const pending = answers.filter((a) => a.needsManualGrading && a.marksAwarded === null).length;

  attempt.obtainedMarks = Math.max(0, round2(obtained));
  attempt.percentage = attempt.totalMarks > 0 ? round2((attempt.obtainedMarks / attempt.totalMarks) * 100) : 0;
  attempt.evaluationStatus = pending > 0 ? 'pending' : 'completed';
  attempt.status = pending > 0 ? ATTEMPT_STATUS.SUBMITTED : ATTEMPT_STATUS.EVALUATED;
  await attempt.save();
  return attempt;
}
