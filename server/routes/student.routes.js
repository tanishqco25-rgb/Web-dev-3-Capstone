import { Router } from 'express';
import { listMyExams, getMyExam, start, myResults, myResultDetail, myAnalytics, myReportCsv } from '../controllers/student.controller.js';
import { myClasses } from '../controllers/user.controller.js';
import { protect, authorize } from '../middleware/auth.js';
import { validateIds } from '../middleware/validate.js';

const router = Router();
router.use(protect, authorize('student'));
router.get('/exams', listMyExams);
router.get('/exams/:id', validateIds('id'), getMyExam);
router.post('/exams/:id/start', validateIds('id'), start);
router.get('/results', myResults);
router.get('/results/:id', validateIds('id'), myResultDetail);
router.get('/analytics', myAnalytics);
router.get('/report.csv', myReportCsv);
router.get('/classes', myClasses);
export default router;
