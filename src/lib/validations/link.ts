import { z } from 'zod';
import { normalizeSourceUrl, validateSafeImageUrl } from '@/lib/utils/source';

const sourceTypeSchema = z.enum(['video', 'post', 'reading']);

const collectionIdsSchema = z
  .array(z.string().uuid('Please select valid collections.'))
  .min(1, 'Please select at least one collection.')
  .max(25, 'You can assign a link to up to 25 collections.');

const baseLinkSchema = z.object({
  url: z
    .string()
    .trim()
    .min(1, 'Link URL is required.')
    .superRefine((val, ctx) => {
      const res = normalizeSourceUrl(val);
      if (!res.valid) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: res.error,
        });
      }
    }),
  collectionId: z.string().uuid('Please select a valid collection.').optional(),
  collectionIds: collectionIdsSchema.optional(),
  sourceId: z.string().uuid('Please select a valid source.').optional(),
  sourceType: sourceTypeSchema.optional(),
  title: z
    .string()
    .trim()
    .max(250, 'Title must be 250 characters or fewer.')
    .optional()
    .or(z.literal('')),
  description: z
    .string()
    .trim()
    .max(500, 'Description must be 500 characters or fewer.')
    .optional()
    .or(z.literal('')),
  notes: z
    .string()
    .max(10000, 'Notes must be 10,000 characters or fewer.')
    .optional()
    .or(z.literal('')),
  tags: z
    .array(z.string().trim().min(1).max(32))
    .max(15, 'You can add up to 15 tags.')
    .optional()
    .default([]),
  thumbnailUrl: z
    .string()
    .trim()
    .optional()
    .or(z.literal(''))
    .superRefine((val, ctx) => {
      if (!val) return;
      const res = validateSafeImageUrl(val);
      if (!res.valid) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: res.error,
        });
      }
    }),
  isFavorite: z.boolean().optional().default(false),
  isPinned: z.boolean().optional().default(false),
});

export const createLinkSchema = baseLinkSchema.superRefine((val, ctx) => {
  if (!val.sourceId) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['sourceId'],
      message: 'Please select a source.',
    });
  }
  if (!val.sourceType) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['sourceType'],
      message: 'Please select a category.',
    });
  }
  const hasMany = Array.isArray(val.collectionIds) && val.collectionIds.length > 0;
  const hasOne = Boolean(val.collectionId);
  if (!hasMany && !hasOne) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['collectionIds'],
      message: 'Please select at least one collection.',
    });
  }
});

export const updateLinkSchema = baseLinkSchema.partial().extend({
  id: z.string().uuid(),
  collectionIds: collectionIdsSchema.optional(),
  tags: z.array(z.string().trim().min(1).max(32)).max(15, 'You can add up to 15 tags.').optional(),
  isFavorite: z.boolean().optional(),
  isPinned: z.boolean().optional(),
});

export const setLinkCollectionsSchema = z.object({
  id: z.string().uuid(),
  collectionIds: collectionIdsSchema,
});

export const updateLinkNotesSchema = z.object({
  id: z.string().uuid(),
  notes: z.string().max(10000, 'Notes must be 10,000 characters or fewer.'),
});

export type CreateLinkInput = z.infer<typeof createLinkSchema>;
export type UpdateLinkInput = z.infer<typeof updateLinkSchema>;
