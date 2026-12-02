import { z } from 'zod';
import { objectId } from './common.js';

const base = z.object({
  title: z.string().trim().min(3).max(150),
  description: z.string().trim().max(1000).optional().default(''),
  instructions: z.string().trim().max(5000).optional().default(''),
  subject: z.string().trim().min(2).max(80),
  duration: z.coerce.number().int().min(1).max(600),
  startDate: z.coerce.date(),
  endDate: z.coerce.date(),
  passingPercentage: z.coerce.number().min(0).max(100).default(40),
  negativeMarking: z
    .object({
      enabled: z.boolean().default(false),
      penaltyPercent: z.coerce.number().min(0).max(100).default(25),
    })
    .default({}),
  maxAttempts: z.coerce.number().int().min(1).max(10).default(1),
  resultRelease: z.enum(['immediate', 'after_end', 'manual']).default('after_end'),
  showCorrectAnswers: z.boolean().default(true),
  questions: z
    .array(z.object({ question: objectId, marks: z.coerce.number().min(0.25).max(100) }))
    .min(1, 'Select at least one question')
    .max(200),
  classes: z.array(objectId).max(50).default([]),
});

export const examCreateSchema = base.refine((d) => d.endDate > d.startDate, {
  message: 'End date must be after the start date',
  path: ['endDate'],
});

export const examUpdateSchema = base.partial();
