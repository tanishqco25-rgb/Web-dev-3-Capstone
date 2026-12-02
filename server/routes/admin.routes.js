import { Router } from 'express';
import { stats, auditLogs, allAttempts } from '../controllers/admin.controller.js';
import { protect, authorize } from '../middleware/auth.js';

const router = Router();
router.use(protect, authorize('admin'));
router.get('/stats', stats);
router.get('/audit-logs', auditLogs);
router.get('/attempts', allAttempts);
export default router;
