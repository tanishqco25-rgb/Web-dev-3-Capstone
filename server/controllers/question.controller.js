import Question from '../models/Question.js';
import ExamQuestion from '../models/ExamQuestion.js';
import AppError from '../utils/AppError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { assertOwnerOrAdmin, isAdmin } from '../utils/access.js';
import { escapeRegex, getPaging, pageResult } from '../utils/helpers.js';
import { distinctMeta } from '../services/analytics.service.js';

const ownerFilter = (user) => (isAdmin(user) ? {} : { createdBy: user._id });
const clean = (b) => ({ ...b, correctAnswer: b.correctAnswer === undefined ? '' : String(b.correctAnswer) });

export const listQuestions = asyncHandler(async (req, res) => {
  const { search, subject, topic, difficulty, type } = req.query;
  const filter = { ...ownerFilter(req.user) };
  if (subject) filter.subject = subject;
  if (topic) filter.topic = topic;
  if (difficulty) filter.difficulty = difficulty;
  if (type) filter.type = type;
  if (search) filter.text = new RegExp(escapeRegex(search), 'i');
  const paging = getPaging(req.query, 20, 100);
  const [data, total] = await Promise.all([
    Question.find(filter).sort('-createdAt').skip(paging.skip).limit(paging.limit).lean(),
    Question.countDocuments(filter),
  ]);
  res.json({ success: true, ...pageResult(data, total, paging) });
});

export const questionMeta = asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await distinctMeta(ownerFilter(req.user))) });
});

export const getQuestion = asyncHandler(async (req, res) => {
  const q = await Question.findById(req.params.id).lean();
  assertOwnerOrAdmin(q, req.user, 'question');
  res.json({ success: true, data: q });
});

export const createQuestion = asyncHandler(async (req, res) => {
  const q = await Question.create({ ...clean(req.body), createdBy: req.user._id });
  res.status(201).json({ success: true, data: q });
});

export const updateQuestion = asyncHandler(async (req, res) => {
  const q = await Question.findById(req.params.id);
  assertOwnerOrAdmin(q, req.user, 'question');
  q.set(clean(req.body));
  await q.save();
  res.json({ success: true, data: q });
});

export const deleteQuestion = asyncHandler(async (req, res) => {
  const q = await Question.findById(req.params.id);
  assertOwnerOrAdmin(q, req.user, 'question');
  if (await ExamQuestion.exists({ question: q._id })) {
    throw new AppError('This question is used in an examination and cannot be deleted', 409);
  }
  await q.deleteOne();
  res.json({ success: true, message: 'Question deleted' });
});
