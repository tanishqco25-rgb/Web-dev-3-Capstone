import AppError from './AppError.js';
import { ROLES } from './constants.js';

export const isAdmin = (user) => user.role === ROLES.ADMIN;

/** Admins manage everything; teachers only what they created. */
export function assertOwnerOrAdmin(doc, user, label = 'resource') {
  if (!doc) throw new AppError(`${label} not found`, 404);
  if (isAdmin(user)) return;
  if (String(doc.createdBy) !== String(user._id)) throw new AppError(`You do not have access to this ${label}`, 403);
}
