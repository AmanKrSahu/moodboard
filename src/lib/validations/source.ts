import { z } from 'zod';

const hexColorRegex = /^#[0-9A-Fa-f]{6}$/;

export const sourceSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Source name is required.')
    .max(60, 'Source name must be 60 characters or fewer.'),
  sourceType: z.enum(['video', 'post', 'reading']).nullable().optional(),
  domains: z
    .string()
    .trim()
    .max(240, 'Domains must be 240 characters or fewer.')
    .optional()
    .or(z.literal('')),
  icon: z.string().trim().max(60).optional().or(z.literal('')),
  color: z.string().trim().regex(hexColorRegex, 'Color must be a valid hex value (e.g. #6366F1).'),
});

export type SourceInput = z.infer<typeof sourceSchema>;
