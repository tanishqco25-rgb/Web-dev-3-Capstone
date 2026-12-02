import { Router } from 'express';
import {
  createExam, listExams, getExam, updateExam, deleteExam, setPublished, releaseResults, examAttempts,
} from '../controllers/exam.controller.js';
import { protect, authorize } from '../middleware/auth.js';
import { validate, validateIds } from '../middleware/validate.js';
import { examCreateSchema, examUpdateSchema } from '../validators/exam.validators.js';
import { publishSchema } from '../validators/misc.validators.js';

const router = Router();
router.use(protect, authorize('teacher', 'admin'));
router.get('/', listExams);
router.post('/', validate(examCreateSchema), createExam);
router.get('/:id', validateIds('id'), getExam);
router.put('/:id', validateIds('id'), validate(examUpdateSchema), updateExam);
router.delete('/:id', validateIds('id'), deleteExam);
router.patch('/:id/publish', validateIds('id'), validate(publishSchema), setPublished);
router.patch('/:id/release-results', validateIds('id'), validate(publishSchema), releaseResults);
router.get('/:id/attempts', validateIds('id'), examAttempts);
export default router;
