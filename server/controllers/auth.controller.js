import User from '../models/User.js';
import AppError from '../utils/AppError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { signToken } from '../utils/jwt.js';
import { AUDIT, ROLES } from '../utils/constants.js';
import { logAudit } from '../services/audit.service.js';

const authResponse = (res, user, status = 200) => res.status(status).json({ success: true, token: signToken(user), user });

export const register = asyncHandler(async (req, res) => {
  const { name, email, password, rollNumber } = req.body;
  if (await User.exists({ email })) throw new AppError('An account with this email already exists', 409);
  // Self-registration always creates a student; other roles are assigned by an admin.
  const user = await User.create({ name, email, password, rollNumber, role: ROLES.STUDENT });
  await logAudit({ req, user, action: AUDIT.USER_REGISTERED, entityType: 'User', entityId: user._id });
  authResponse(res, user, 201);
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+password');
  if (!user || !(await user.comparePassword(password))) throw new AppError('Invalid email or password', 401);
  if (!user.isActive) throw new AppError('Your account has been deactivated. Contact an administrator.', 403);
  user.lastLoginAt = new Date();
  await user.save();
  await logAudit({ req, user, action: AUDIT.USER_LOGIN, entityType: 'User', entityId: user._id });
  authResponse(res, user);
});

// JWTs are stateless: logout is recorded server-side and the client discards the token.
export const logout = asyncHandler(async (req, res) => {
  await logAudit({ req, action: AUDIT.USER_LOGOUT, entityType: 'User', entityId: req.user._id });
  res.json({ success: true, message: 'Logged out' });
});

export const me = asyncHandler(async (req, res) => res.json({ success: true, user: req.user }));

export const updateProfile = asyncHandler(async (req, res) => {
  Object.assign(req.user, req.body);
  await req.user.save();
  res.json({ success: true, user: req.user });
});

export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const user = await User.findById(req.user._id).select('+password');
  if (!(await user.comparePassword(currentPassword))) throw new AppError('Current password is incorrect', 400);
  if (currentPassword === newPassword) throw new AppError('New password must be different from the current one', 400);
  user.password = newPassword;
  await user.save();
  res.json({ success: true, message: 'Password updated' });
});
