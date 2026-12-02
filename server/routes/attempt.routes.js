import { Router } from 'express';
import { getAttempt, saveAnswer, submit } from '../controllers/student.controller.js';
import { protect, authorize } from '../middleware/auth.js';
import { validate, validateIds } from '../middleware/validate.js';
import { saveAnswerSchema, submitSchema } from '../validators/misc.validators.js';

const router = Router();
router.use(protect, authorize('student'));
router.get('/:id', validateIds('id'), getAttempt);
router.put('/:id/answers/:questionId', validateIds('id', 'questionId'), validate(saveAnswerSchema), saveAnswer);
router.post('/:id/submit', validateIds('id'), validate(submitSchema), submit);
export default router;
