import { z } from 'zod';

const hexColorRegex = /^#[0-9A-Fa-f]{6}$/;

export const projectStatusSchema = z.enum([
  'not_started',
  'active',
  'on_hold',
  'at_risk',
  'completed',
]);
export const manualProjectStatusSchema = z.enum(['active', 'on_hold', 'completed']);

export const projectSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Project name is required.')
      .max(60, 'Project name must be 60 characters or fewer.'),
    description: z
      .string()
      .trim()
      .max(240, 'Description must be 240 characters or fewer.')
      .optional()
      .or(z.literal('')),
    icon: z.string().trim().max(60).optional().or(z.literal('')),
    color: z
      .string()
      .trim()
      .regex(hexColorRegex, 'Color must be a valid hex value (e.g. #6366F1).'),
    status: projectStatusSchema.default('active'),
    startDate: z.string().optional().nullable().or(z.literal('')),
    dueDate: z.string().optional().nullable().or(z.literal('')),
  })
  .refine(
    data => {
      if (!data.startDate || !data.dueDate) return true;
      const start = new Date(data.startDate).getTime();
      const due = new Date(data.dueDate).getTime();
      if (Number.isNaN(start) || Number.isNaN(due)) return true;
      return due >= start;
    },
    {
      message: 'Target date cannot be before start date.',
      path: ['dueDate'],
    }
  );

export type ProjectInput = z.input<typeof projectSchema>;
export type ParsedProjectInput = z.output<typeof projectSchema>;
