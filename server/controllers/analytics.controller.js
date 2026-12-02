import Exam from '../models/Exam.js';
import ExamAttempt from '../models/ExamAttempt.js';
import Question from '../models/Question.js';
import asyncHandler from '../utils/asyncHandler.js';
import { assertOwnerOrAdmin, isAdmin } from '../utils/access.js';
import { toCsv } from '../utils/helpers.js';
import { examAnalytics, examWisePerformance } from '../services/analytics.service.js';

export const staffOverview = asyncHandler(async (req, res) => {
  const mine = isAdmin(req.user) ? {} : { createdBy: req.user._id };
  const exams = await Exam.find(mine).sort('-createdAt').lean();
  const ids = exams.map((e) => e._id);
  const [questions, attempts, pending] = await Promise.all([
    Question.countDocuments(mine),
    ExamAttempt.countDocuments({ exam: { $in: ids } }),
    ExamAttempt.countDocuments({ exam: { $in: ids }, status: 'submitted' }),
  ]);
  res.json({
    success: true,
    summary: { questions, exams: exams.length, published: exams.filter((e) => e.isPublished).length, attempts, pendingEvaluations: pending },
    examWise: await examWisePerformance(exams),
  });
});

export const singleExamAnalytics = asyncHandler(async (req, res) => {
  const exam = await Exam.findById(req.params.id).lean();
  assertOwnerOrAdmin(exam, req.user, 'examination');
  res.json({ success: true, ...(await examAnalytics(exam)) });
});

export const examReportCsv = asyncHandler(async (req, res) => {
  const exam = await Exam.findById(req.params.id).lean();
  assertOwnerOrAdmin(exam, req.user, 'examination');
  const attempts = await ExamAttempt.find({ exam: exam._id, status: { $ne: 'in_progress' } }).populate('student', 'name email rollNumber').sort('student').lean();
  const csv = toCsv(attempts, [
    { label: 'Student', value: (a) => a.student?.name },
    { label: 'Email', value: (a) => a.student?.email },
    { label: 'Roll Number', value: (a) => a.student?.rollNumber },
    { label: 'Attempt', value: (a) => a.attemptNumber },
    { label: 'Submitted At', value: (a) => a.submittedAt },
    { label: 'Submission', value: (a) => a.submissionType },
    { label: 'Evaluation Status', value: (a) => a.evaluationStatus },
    { label: 'Obtained Marks', value: (a) => a.obtainedMarks },
    { label: 'Total Marks', value: (a) => a.totalMarks },
    { label: 'Percentage', value: (a) => a.percentage },
    { label: 'Result', value: (a) => (a.status !== 'evaluated' ? 'Pending' : a.percentage >= exam.passingPercentage ? 'Pass' : 'Fail') },
  ]);
  const safeName = exam.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase().slice(0, 50);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${safeName}-report.csv"`);
  res.send(csv);
});
