import { z } from 'zod';

export const questionSchema = z
  .object({
    type: z.enum(['mcq', 'truefalse', 'short']),
    text: z.string().trim().min(5).max(2000),
    options: z.array(z.string().trim().min(1).max(500)).max(6).optional().default([]),
    correctAnswer: z.union([z.string(), z.number(), z.boolean()]).optional(),
    explanation: z.string().trim().max(2000).optional().default(''),
    subject: z.string().trim().min(2).max(80),
    topic: z.string().trim().min(1).max(80),
    difficulty: z.enum(['easy', 'medium', 'hard']),
    marks: z.coerce.number().min(0.25).max(100),
  })
  .superRefine((d, ctx) => {
    if (d.type === 'mcq') {
      if (d.options.length < 2) ctx.addIssue({ code: 'custom', path: ['options'], message: 'MCQ needs at least 2 options' });
      const idx = Number(d.correctAnswer);
      if (d.correctAnswer === undefined || !Number.isInteger(idx) || idx < 0 || idx >= d.options.length) {
        ctx.addIssue({ code: 'custom', path: ['correctAnswer'], message: 'Select the correct option' });
      }
    }
    if (d.type === 'truefalse' && !['true', 'false'].includes(String(d.correctAnswer))) {
      ctx.addIssue({ code: 'custom', path: ['correctAnswer'], message: 'Choose True or False' });
    }
  });

export const questionQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  subject: z.string().trim().max(80).optional(),
  topic: z.string().trim().max(80).optional(),
  difficulty: z.enum(['easy', 'medium', 'hard']).optional(),
  type: z.enum(['mcq', 'truefalse', 'short']).optional(),
  page: z.string().optional(),
  limit: z.string().optional(),
});
