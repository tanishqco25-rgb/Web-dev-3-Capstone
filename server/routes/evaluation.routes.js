import { Router } from 'express';
import { pendingEvaluations, getAttemptForEvaluation, gradeAnswer } from '../controllers/evaluation.controller.js';
import { protect, authorize } from '../middleware/auth.js';
import { validate, validateIds } from '../middleware/validate.js';
import { gradeSchema } from '../validators/misc.validators.js';

const router = Router();
router.use(protect, authorize('teacher', 'admin'));
router.get('/pending', pendingEvaluations);
router.get('/attempts/:attemptId', validateIds('attemptId'), getAttemptForEvaluation);
router.put('/answers/:answerId', validateIds('answerId'), validate(gradeSchema), gradeAnswer);
export default router;
