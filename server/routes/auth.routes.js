import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import env from '../config/env.js';
import { register, login, logout, me, updateProfile, changePassword } from '../controllers/auth.controller.js';
import { protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { registerSchema, loginSchema, profileSchema, changePasswordSchema } from '../validators/auth.validators.js';

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 50,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => env.NODE_ENV === 'test',
  message: { success: false, message: 'Too many attempts. Please try again later.' },
});

const router = Router();
router.post('/register', limiter, validate(registerSchema), register);
router.post('/login', limiter, validate(loginSchema), login);
router.post('/logout', protect, logout);
router.get('/me', protect, me);
router.put('/profile', protect, validate(profileSchema), updateProfile);
router.put('/change-password', protect, validate(changePasswordSchema), changePassword);
export default router;
