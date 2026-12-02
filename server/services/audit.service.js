import AuditLog from '../models/AuditLog.js';

/** Records an audit entry. Never throws: auditing must not break the main operation. */
export async function logAudit({ req, user, action, entityType, entityId, details }) {
  try {
    const actor = user || req?.user;
    await AuditLog.create({
      user: actor?._id,
      actorName: actor?.name,
      actorRole: actor?.role,
      action,
      entityType,
      entityId,
      details,
      ip: req?.ip,
    });
  } catch (err) {
    console.error('[audit] failed to write log', err.message);
  }
}
