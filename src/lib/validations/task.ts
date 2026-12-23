import { z } from 'zod';

export const taskStatusSchema = z.enum(['not_started', 'todo', 'in_progress', 'at_risk', 'done']);
export const manualTaskStatusSchema = z.enum(['todo', 'in_progress', 'done']);
const taskPrioritySchema = z.enum(['low', 'medium', 'high']);

function isValidDateRange(data: { startDate?: string | null; dueDate?: string | null }): boolean {
  if (!data.startDate || !data.dueDate) return true;
  const start = new Date(data.startDate).getTime();
  const due = new Date(data.dueDate).getTime();
  if (Number.isNaN(start) || Number.isNaN(due)) return true;
  return due >= start;
}

export const createTaskSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, 'Task title is required.')
      .max(160, 'Task title must be 160 characters or fewer.'),
    description: z
      .string()
      .trim()
      .max(2000, 'Description must be 2,000 characters or fewer.')
      .optional()
      .or(z.literal('')),
    projectId: z.string().uuid().nullable().optional(),
    projectIds: z.array(z.string().uuid()).optional(),
    linkId: z.string().uuid().nullable().optional(),
    linkIds: z.array(z.string().uuid()).optional(),
    status: taskStatusSchema.default('todo'),
    priority: taskPrioritySchema.default('medium'),
    startDate: z.string().optional().nullable().or(z.literal('')),
    dueDate: z.string().optional().nullable().or(z.literal('')),
  })
  .refine(isValidDateRange, {
    message: 'Due date cannot be before start date.',
    path: ['dueDate'],
  });

export const updateTaskSchema = z
  .object({
    id: z.string().uuid(),
    title: z
      .string()
      .trim()
      .min(1, 'Task title is required.')
      .max(160, 'Task title must be 160 characters or fewer.')
      .optional(),
    description: z
      .string()
      .trim()
      .max(2000, 'Description must be 2,000 characters or fewer.')
      .nullable()
      .optional(),
    projectId: z.string().uuid().nullable().optional(),
    projectIds: z.array(z.string().uuid()).optional(),
    linkId: z.string().uuid().nullable().optional(),
    linkIds: z.array(z.string().uuid()).optional(),
    status: taskStatusSchema.optional(),
    priority: taskPrioritySchema.optional(),
    startDate: z.string().nullable().optional(),
    dueDate: z.string().nullable().optional(),
  })
  .refine(isValidDateRange, {
    message: 'Due date cannot be before start date.',
    path: ['dueDate'],
  });

export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
