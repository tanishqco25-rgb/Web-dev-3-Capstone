import { Router } from 'express';
import { listQuestions, questionMeta, getQuestion, createQuestion, updateQuestion, deleteQuestion } from '../controllers/question.controller.js';
import { protect, authorize } from '../middleware/auth.js';
import { validate, validateIds } from '../middleware/validate.js';
import { questionSchema, questionQuerySchema } from '../validators/question.validators.js';

const router = Router();
router.use(protect, authorize('teacher', 'admin'));
router.get('/', validate(questionQuerySchema, 'query'), listQuestions);
router.get('/meta', questionMeta);
router.post('/', validate(questionSchema), createQuestion);
router.get('/:id', validateIds('id'), getQuestion);
router.put('/:id', validateIds('id'), validate(questionSchema), updateQuestion);
router.delete('/:id', validateIds('id'), deleteQuestion);
export default router;
