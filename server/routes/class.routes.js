import { Router } from 'express';
import { listClasses, getClass, createClass, updateClass, deleteClass, addStudents, removeStudent } from '../controllers/class.controller.js';
import { protect, authorize } from '../middleware/auth.js';
import { validate, validateIds } from '../middleware/validate.js';
import { classSchema, studentIdsSchema } from '../validators/misc.validators.js';

const router = Router();
router.use(protect);
router.get('/', authorize('admin', 'teacher'), listClasses);
router.get('/:id', authorize('admin', 'teacher'), validateIds('id'), getClass);
router.post('/', authorize('admin'), validate(classSchema), createClass);
router.put('/:id', authorize('admin'), validateIds('id'), validate(classSchema), updateClass);
router.delete('/:id', authorize('admin'), validateIds('id'), deleteClass);
router.post('/:id/students', authorize('admin'), validateIds('id'), validate(studentIdsSchema), addStudents);
router.delete('/:id/students/:studentId', authorize('admin'), validateIds('id', 'studentId'), removeStudent);
export default router;
