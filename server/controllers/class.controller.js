import Class from '../models/Class.js';
import User from '../models/User.js';
import ExamAssignment from '../models/ExamAssignment.js';
import AppError from '../utils/AppError.js';
import asyncHandler from '../utils/asyncHandler.js';

export const listClasses = asyncHandler(async (_req, res) => {
  const classes = await Class.find().sort('name').lean();
  res.json({ success: true, data: classes.map((c) => ({ ...c, studentCount: c.students.length, students: undefined })) });
});

export const getClass = asyncHandler(async (req, res) => {
  const cls = await Class.findById(req.params.id).populate('students', 'name email rollNumber isActive').lean();
  if (!cls) throw new AppError('Class not found', 404);
  res.json({ success: true, data: cls });
});

export const createClass = asyncHandler(async (req, res) => {
  const cls = await Class.create({ ...req.body, createdBy: req.user._id });
  res.status(201).json({ success: true, data: cls });
});

export const updateClass = asyncHandler(async (req, res) => {
  const cls = await Class.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!cls) throw new AppError('Class not found', 404);
  res.json({ success: true, data: cls });
});

export const deleteClass = asyncHandler(async (req, res) => {
  if (await ExamAssignment.exists({ class: req.params.id })) {
    throw new AppError('This class has examinations assigned to it and cannot be deleted', 409);
  }
  const cls = await Class.findByIdAndDelete(req.params.id);
  if (!cls) throw new AppError('Class not found', 404);
  res.json({ success: true, message: 'Class deleted' });
});

export const addStudents = asyncHandler(async (req, res) => {
  const students = await User.find({ _id: { $in: req.body.studentIds }, role: 'student' }).select('_id').lean();
  if (!students.length) throw new AppError('No valid students found', 400);
  const cls = await Class.findByIdAndUpdate(req.params.id, { $addToSet: { students: { $each: students.map((s) => s._id) } } }, { new: true });
  if (!cls) throw new AppError('Class not found', 404);
  res.json({ success: true, data: { id: cls._id, studentCount: cls.students.length } });
});

export const removeStudent = asyncHandler(async (req, res) => {
  const cls = await Class.findByIdAndUpdate(req.params.id, { $pull: { students: req.params.studentId } }, { new: true });
  if (!cls) throw new AppError('Class not found', 404);
  res.json({ success: true, data: { id: cls._id, studentCount: cls.students.length } });
});
