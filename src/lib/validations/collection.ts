import { z } from 'zod';

const hexColorRegex = /^#[0-9A-Fa-f]{6}$/;

export const collectionSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Collection name is required.')
    .max(60, 'Collection name must be 60 characters or fewer.'),
  description: z
    .string()
    .trim()
    .max(240, 'Description must be 240 characters or fewer.')
    .optional()
    .or(z.literal('')),
  icon: z.string().trim().max(60).optional().or(z.literal('')),
  color: z.string().trim().regex(hexColorRegex, 'Color must be a valid hex value (e.g. #6366F1).'),
});

export type CollectionInput = z.infer<typeof collectionSchema>;
