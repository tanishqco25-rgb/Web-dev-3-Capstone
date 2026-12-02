import User from '../models/User.js';
import Exam from '../models/Exam.js';
import ExamAttempt from '../models/ExamAttempt.js';
import Class from '../models/Class.js';
import AuditLog from '../models/AuditLog.js';
import asyncHandler from '../utils/asyncHandler.js';
import { getPaging, pageResult } from '../utils/helpers.js';

export const stats = asyncHandler(async (_req, res) => {
  const [students, teachers, admins, exams, publishedExams, attempts, inProgress, classes, recentAttempts] = await Promise.all([
    User.countDocuments({ role: 'student' }),
    User.countDocuments({ role: 'teacher' }),
    User.countDocuments({ role: 'admin' }),
    Exam.countDocuments(),
    Exam.countDocuments({ isPublished: true }),
    ExamAttempt.countDocuments(),
    ExamAttempt.countDocuments({ status: 'in_progress' }),
    Class.countDocuments(),
    ExamAttempt.find().sort('-startedAt').limit(8).populate('student', 'name').populate('exam', 'title').lean(),
  ]);
  res.json({ success: true, stats: { students, teachers, admins, exams, publishedExams, attempts, inProgress, classes }, recentAttempts });
});

export const auditLogs = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.action) filter.action = String(req.query.action);
  const from = req.query.from ? new Date(String(req.query.from)) : null;
  const to = req.query.to ? new Date(String(req.query.to)) : null;
  if (from && !Number.isNaN(from.getTime())) filter.createdAt = { ...filter.createdAt, $gte: from };
  if (to && !Number.isNaN(to.getTime())) filter.createdAt = { ...filter.createdAt, $lte: to };
  const paging = getPaging(req.query, 25, 100);
  const [data, total] = await Promise.all([
    AuditLog.find(filter).sort('-createdAt').skip(paging.skip).limit(paging.limit).lean(),
    AuditLog.countDocuments(filter),
  ]);
  res.json({ success: true, ...pageResult(data, total, paging) });
});

export const allAttempts = asyncHandler(async (req, res) => {
  const filter = {};
  if (['in_progress', 'submitted', 'evaluated'].includes(req.query.status)) filter.status = req.query.status;
  if (/^[0-9a-fA-F]{24}$/.test(String(req.query.exam || ''))) filter.exam = req.query.exam;
  const paging = getPaging(req.query, 25, 100);
  const [data, total] = await Promise.all([
    ExamAttempt.find(filter).sort('-startedAt').skip(paging.skip).limit(paging.limit).populate('student', 'name email').populate('exam', 'title subject').lean(),
    ExamAttempt.countDocuments(filter),
  ]);
  res.json({ success: true, ...pageResult(data, total, paging) });
});
