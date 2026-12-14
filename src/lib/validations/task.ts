import { z } from 'zod';

export const taskStatusSchema = z.enum(['todo', 'in_progress', 'done']);
const taskPrioritySchema = z.enum(['low', 'medium', 'high']);

export const createTaskSchema = z.object({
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
  linkId: z.string().uuid().nullable().optional(),
  status: taskStatusSchema.default('todo'),
  priority: taskPrioritySchema.default('medium'),
  dueDate: z.string().optional().nullable().or(z.literal('')),
});

export const updateTaskSchema = z.object({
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
  linkId: z.string().uuid().nullable().optional(),
  status: taskStatusSchema.optional(),
  priority: taskPrioritySchema.optional(),
  dueDate: z.string().nullable().optional(),
});

export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
