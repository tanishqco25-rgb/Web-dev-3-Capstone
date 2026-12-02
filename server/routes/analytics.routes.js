import { Router } from 'express';
import { staffOverview, singleExamAnalytics, examReportCsv } from '../controllers/analytics.controller.js';
import { protect, authorize } from '../middleware/auth.js';
import { validateIds } from '../middleware/validate.js';

const router = Router();
router.use(protect, authorize('teacher', 'admin'));
router.get('/overview', staffOverview);
router.get('/exams/:id', validateIds('id'), singleExamAnalytics);
router.get('/exams/:id/report.csv', validateIds('id'), examReportCsv);
export default router;
