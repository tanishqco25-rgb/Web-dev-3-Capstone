import { z } from 'zod';
import { objectId, password } from './common.js';

export const userCreateSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().toLowerCase().email().max(120),
  password,
  role: z.enum(['admin', 'teacher', 'student']),
  rollNumber: z.string().trim().max(40).optional(),
});
export const roleSchema = z.object({ role: z.enum(['admin', 'teacher', 'student']) });
export const statusSchema = z.object({ isActive: z.boolean() });

export const classSchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(500).optional().default(''),
});
export const studentIdsSchema = z.object({ studentIds: z.array(objectId).min(1).max(500) });

export const publishSchema = z.object({ publish: z.boolean() });

export const saveAnswerSchema = z.object({
  response: z.string().max(5000).default(''),
  markedForReview: z.boolean().optional().default(false),
});
export const submitSchema = z.object({
  answers: z
    .array(
      z.object({
        questionId: objectId,
        response: z.string().max(5000).default(''),
        markedForReview: z.boolean().optional().default(false),
      })
    )
    .max(200)
    .optional()
    .default([]),
});

export const gradeSchema = z.object({
  marksAwarded: z.coerce.number().min(0),
  feedback: z.string().trim().max(1000).optional().default(''),
});
