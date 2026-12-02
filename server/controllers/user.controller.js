import User from '../models/User.js';
import Class from '../models/Class.js';
import AppError from '../utils/AppError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { AUDIT } from '../utils/constants.js';
import { escapeRegex, getPaging, pageResult } from '../utils/helpers.js';
import { logAudit } from '../services/audit.service.js';

export const listUsers = asyncHandler(async (req, res) => {
  const { role, isActive, search } = req.query;
  const filter = {};
  if (['admin', 'teacher', 'student'].includes(role)) filter.role = role;
  if (isActive === 'true' || isActive === 'false') filter.isActive = isActive === 'true';
  if (search) {
    const rx = new RegExp(escapeRegex(String(search).slice(0, 60)), 'i');
    filter.$or = [{ name: rx }, { email: rx }, { rollNumber: rx }];
  }
  const paging = getPaging(req.query, 20, 200);
  const [data, total] = await Promise.all([
    User.find(filter).sort('-createdAt').skip(paging.skip).limit(paging.limit),
    User.countDocuments(filter),
  ]);
  res.json({ success: true, ...pageResult(data, total, paging) });
});

export const createUser = asyncHandler(async (req, res) => {
  if (await User.exists({ email: req.body.email })) throw new AppError('An account with this email already exists', 409);
  const user = await User.create(req.body);
  await logAudit({ req, action: AUDIT.USER_CREATED, entityType: 'User', entityId: user._id, details: { role: user.role, email: user.email } });
  res.status(201).json({ success: true, user });
});

export const updateRole = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw new AppError('User not found', 404);
  if (String(user._id) === String(req.user._id)) throw new AppError('You cannot change your own role', 400);
  const from = user.role;
  user.role = req.body.role;
  await user.save();
  await logAudit({ req, action: AUDIT.ROLE_CHANGED, entityType: 'User', entityId: user._id, details: { email: user.email, from, to: user.role } });
  res.json({ success: true, user });
});

export const updateStatus = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw new AppError('User not found', 404);
  if (String(user._id) === String(req.user._id)) throw new AppError('You cannot deactivate your own account', 400);
  user.isActive = req.body.isActive;
  await user.save();
  await logAudit({ req, action: AUDIT.USER_STATUS_CHANGED, entityType: 'User', entityId: user._id, details: { email: user.email, isActive: user.isActive } });
  res.json({ success: true, user });
});

/** Classes a student belongs to (used on the profile page). */
export const myClasses = asyncHandler(async (req, res) => {
  const classes = await Class.find({ students: req.user._id }).select('name description').lean();
  res.json({ success: true, data: classes });
});
