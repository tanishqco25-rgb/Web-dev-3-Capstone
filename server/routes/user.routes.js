import { Router } from 'express';
import { listUsers, createUser, updateRole, updateStatus } from '../controllers/user.controller.js';
import { protect, authorize } from '../middleware/auth.js';
import { validate, validateIds } from '../middleware/validate.js';
import { userCreateSchema, roleSchema, statusSchema } from '../validators/misc.validators.js';

const router = Router();
router.use(protect, authorize('admin'));
router.get('/', listUsers);
router.post('/', validate(userCreateSchema), createUser);
router.patch('/:id/role', validateIds('id'), validate(roleSchema), updateRole);
router.patch('/:id/status', validateIds('id'), validate(statusSchema), updateStatus);
export default router;
