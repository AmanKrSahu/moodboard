'use server';

import { revalidatePath } from 'next/cache';
import type { Prisma } from '@/generated/prisma/client';
import { getPrisma, getPrismaErrorCode } from '@/lib/db/prisma';
import { requireActionUser } from '@/lib/auth/session';
import {
  createLinkSchema,
  updateLinkNotesSchema,
  updateLinkSchema,
  type CreateLinkInput,
  type UpdateLinkInput,
} from '@/lib/validations/link';
import { normalizeSourceUrl, validateSafeImageUrl } from '@/lib/utils/source';
import type { ActionResult } from '@/lib/actions/auth';

function revalidateLinkViews(linkId?: string, collectionIds?: string[]) {
  revalidatePath('/dashboard');
  revalidatePath('/library');
  revalidatePath('/collections');
  revalidatePath('/favorites');
  revalidatePath('/tasks');
  revalidatePath('/settings');
  if (collectionIds) {
    for (const cid of new Set(collectionIds)) {
      if (cid) revalidatePath(`/collections/${cid}`);
    }
  }
  if (linkId) {
    revalidatePath(`/library/${linkId}`);
  }
}

async function syncLinkTags(
  tx: Prisma.TransactionClient,
  userId: string,
  linkId: string,
  rawTags: string[]
) {
  const normalizedTags = Array.from(
    new Set(rawTags.map(t => t.trim().toLowerCase()).filter(t => t.length > 0 && t.length <= 32))
  ).slice(0, 15);

  await tx.linkTag.deleteMany({ where: { linkId } });

  for (const tagName of normalizedTags) {
    let tag = await tx.tag.findFirst({
      where: {
        userId,
        name: { equals: tagName, mode: 'insensitive' },
      },
      select: { id: true },
    });

    if (!tag) {
      tag = await tx.tag.create({
        data: { userId, name: tagName },
        select: { id: true },
      });
    }

    await tx.linkTag.createMany({
      data: [{ linkId, tagId: tag.id }],
      skipDuplicates: true,
    });
  }
}

export async function createLinkAction(
  input: CreateLinkInput
): Promise<ActionResult<{ id: string }>> {
  const parsed = createLinkSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? 'Invalid link details.',
    };
  }

  const normalized = normalizeSourceUrl(parsed.data.url);
  if (!normalized.valid) {
    return { success: false, error: normalized.error };
  }

  const thumbCheck = validateSafeImageUrl(parsed.data.thumbnailUrl);
  if (!thumbCheck.valid) {
    return { success: false, error: thumbCheck.error };
  }

  try {
    const user = await requireActionUser();
    const prisma = getPrisma();

    const createdId = await prisma.$transaction(async tx => {
      const col = await tx.collection.findFirst({
        where: { id: parsed.data.collectionId, userId: user.id },
        select: { id: true },
      });
      if (!col) {
        throw new Error('COLLECTION_NOT_FOUND');
      }

      const sourceId = parsed.data.sourceId ?? null;
      if (sourceId) {
        const src = await tx.source.findFirst({
          where: { id: sourceId, userId: user.id },
          select: { id: true },
        });
        if (!src) {
          throw new Error('SOURCE_NOT_FOUND');
        }
      }

      const link = await tx.savedLink.create({
        data: {
          userId: user.id,
          collectionId: parsed.data.collectionId,
          sourceId,
          url: normalized.normalizedUrl,
          sourceType: parsed.data.sourceType ?? normalized.sourceType,
          platform: normalized.platform,
          title: parsed.data.title || null,
          description: parsed.data.description || null,
          thumbnailUrl: thumbCheck.url,
          notes: parsed.data.notes || null,
          isFavorite: Boolean(parsed.data.isFavorite),
          isPinned: Boolean(parsed.data.isPinned),
        },
        select: { id: true },
      });

      if (parsed.data.tags && parsed.data.tags.length > 0) {
        await syncLinkTags(tx, user.id, link.id, parsed.data.tags);
      }

      return link.id;
    });

    revalidateLinkViews(createdId, [parsed.data.collectionId]);
    return { success: true, data: { id: createdId } };
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'COLLECTION_NOT_FOUND') {
        return { success: false, error: 'Selected collection was not found.' };
      }
      if (error.message === 'SOURCE_NOT_FOUND') {
        return { success: false, error: 'Selected source was not found.' };
      }
    }
    const code = getPrismaErrorCode(error);
    if (code === 'P2002' || code === '23505') {
      return {
        success: false,
        error: 'This URL is already saved in your library.',
      };
    }
    console.error('Create link error:', error);
    return {
      success: false,
      error: 'Failed to save link. Please try again.',
    };
  }
}

export async function updateLinkAction(input: UpdateLinkInput): Promise<ActionResult> {
  const parsed = updateLinkSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? 'Invalid link details.',
    };
  }

  const {
    id,
    url,
    sourceType,
    sourceId,
    collectionId,
    title,
    description,
    thumbnailUrl,
    notes,
    isFavorite,
    isPinned,
    tags,
  } = parsed.data;

  let normalizedUrl: string | undefined;
  let detectedPlatform: string | undefined;
  let detectedSourceType = sourceType;
  if (url !== undefined) {
    const res = normalizeSourceUrl(url);
    if (!res.valid) {
      return { success: false, error: res.error };
    }
    normalizedUrl = res.normalizedUrl;
    detectedPlatform = res.platform;
    if (!detectedSourceType) {
      detectedSourceType = res.sourceType;
    }
  }

  let safeThumbnail: string | null | undefined;
  if (thumbnailUrl !== undefined) {
    const thumbCheck = validateSafeImageUrl(thumbnailUrl);
    if (!thumbCheck.valid) {
      return { success: false, error: thumbCheck.error };
    }
    safeThumbnail = thumbCheck.url;
  }

  try {
    const user = await requireActionUser();
    const prisma = getPrisma();

    const touchedCollectionIds = await prisma.$transaction(async tx => {
      const existing = await tx.savedLink.findFirst({
        where: { id, userId: user.id },
        select: { id: true, collectionId: true },
      });
      if (!existing) {
        throw new Error('LINK_NOT_FOUND');
      }

      if (collectionId !== undefined) {
        const col = await tx.collection.findFirst({
          where: { id: collectionId, userId: user.id },
          select: { id: true },
        });
        if (!col) {
          throw new Error('COLLECTION_NOT_FOUND');
        }
      }

      if (sourceId) {
        const src = await tx.source.findFirst({
          where: { id: sourceId, userId: user.id },
          select: { id: true },
        });
        if (!src) {
          throw new Error('SOURCE_NOT_FOUND');
        }
      }

      const collectionChanged =
        collectionId !== undefined && collectionId !== existing.collectionId;
      const nextPinned = isPinned !== undefined ? isPinned : collectionChanged ? false : undefined;

      await tx.savedLink.update({
        where: { id },
        data: {
          ...(normalizedUrl !== undefined ? { url: normalizedUrl } : {}),
          ...(detectedPlatform !== undefined ? { platform: detectedPlatform } : {}),
          ...(detectedSourceType !== undefined ? { sourceType: detectedSourceType } : {}),
          ...(sourceId !== undefined ? { sourceId } : {}),
          ...(collectionId !== undefined ? { collectionId } : {}),
          ...(title !== undefined ? { title: title || null } : {}),
          ...(description !== undefined ? { description: description || null } : {}),
          ...(safeThumbnail !== undefined ? { thumbnailUrl: safeThumbnail } : {}),
          ...(notes !== undefined ? { notes: notes || null } : {}),
          ...(isFavorite !== undefined ? { isFavorite } : {}),
          ...(nextPinned !== undefined ? { isPinned: nextPinned } : {}),
        },
      });

      if (tags !== undefined) {
        await syncLinkTags(tx, user.id, id, tags);
      }

      return [existing.collectionId, ...(collectionId ? [collectionId] : [])];
    });

    revalidateLinkViews(id, touchedCollectionIds);
    return { success: true };
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'LINK_NOT_FOUND') {
        return { success: false, error: 'Saved link not found.' };
      }
      if (error.message === 'COLLECTION_NOT_FOUND') {
        return { success: false, error: 'Selected collection was not found.' };
      }
      if (error.message === 'SOURCE_NOT_FOUND') {
        return { success: false, error: 'Selected source was not found.' };
      }
    }
    const code = getPrismaErrorCode(error);
    if (code === 'P2002' || code === '23505') {
      return {
        success: false,
        error: 'Another saved item already uses this URL.',
      };
    }
    console.error('Update link error:', error);
    return {
      success: false,
      error: 'Failed to update link. Please try again.',
    };
  }
}

export async function updateLinkNotesAction(input: {
  id: string;
  notes: string;
}): Promise<ActionResult> {
  const parsed = updateLinkNotesSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? 'Invalid notes content.',
    };
  }

  try {
    const user = await requireActionUser();
    const prisma = getPrisma();

    const updated = await prisma.savedLink.updateMany({
      where: { id: parsed.data.id, userId: user.id },
      data: { notes: parsed.data.notes || null },
    });

    if (updated.count === 0) {
      return { success: false, error: 'Saved link not found.' };
    }

    revalidateLinkViews(parsed.data.id);
    return { success: true };
  } catch (error) {
    console.error('Update notes error:', error);
    return {
      success: false,
      error: 'Failed to save notes. Please try again.',
    };
  }
}

export async function moveLinkCollectionAction(
  linkId: string,
  collectionId: string
): Promise<ActionResult> {
  try {
    const user = await requireActionUser();
    const prisma = getPrisma();

    const existing = await prisma.savedLink.findFirst({
      where: { id: linkId, userId: user.id },
      select: { id: true, collectionId: true },
    });
    if (!existing) {
      return { success: false, error: 'Saved link not found.' };
    }

    const col = await prisma.collection.findFirst({
      where: { id: collectionId, userId: user.id },
      select: { id: true },
    });
    if (!col) {
      return { success: false, error: 'Target collection not found.' };
    }

    const collectionChanged = existing.collectionId !== collectionId;
    await prisma.savedLink.update({
      where: { id: existing.id },
      data: {
        collectionId,
        ...(collectionChanged ? { isPinned: false } : {}),
      },
    });

    revalidateLinkViews(linkId, [existing.collectionId, collectionId]);
    return { success: true };
  } catch (error) {
    console.error('Move link error:', error);
    return {
      success: false,
      error: 'Failed to move link. Please try again.',
    };
  }
}

export async function toggleFavoriteLinkAction(
  linkId: string
): Promise<ActionResult<{ isFavorite: boolean }>> {
  try {
    const user = await requireActionUser();
    const prisma = getPrisma();

    const existing = await prisma.savedLink.findFirst({
      where: { id: linkId, userId: user.id },
      select: { id: true, isFavorite: true },
    });

    if (!existing) {
      return { success: false, error: 'Saved link not found.' };
    }

    const updated = await prisma.savedLink.update({
      where: { id: existing.id },
      data: { isFavorite: !existing.isFavorite },
      select: { isFavorite: true, collectionId: true },
    });

    revalidateLinkViews(linkId, [updated.collectionId]);
    return {
      success: true,
      data: { isFavorite: updated.isFavorite },
    };
  } catch (error) {
    console.error('Toggle favorite error:', error);
    return {
      success: false,
      error: 'Failed to update favorite status.',
    };
  }
}

export async function togglePinLinkAction(
  linkId: string
): Promise<ActionResult<{ isPinned: boolean }>> {
  try {
    const user = await requireActionUser();
    const prisma = getPrisma();

    const existing = await prisma.savedLink.findFirst({
      where: { id: linkId, userId: user.id },
      select: { id: true, isPinned: true, collectionId: true },
    });

    if (!existing) {
      return { success: false, error: 'Saved link not found.' };
    }

    const updated = await prisma.savedLink.update({
      where: { id: existing.id },
      data: { isPinned: !existing.isPinned },
      select: { isPinned: true, collectionId: true },
    });

    revalidateLinkViews(linkId, [updated.collectionId]);
    return {
      success: true,
      data: { isPinned: updated.isPinned },
    };
  } catch (error) {
    console.error('Toggle pin error:', error);
    return {
      success: false,
      error: 'Failed to update pin status.',
    };
  }
}

export async function deleteLinkAction(linkId: string): Promise<ActionResult> {
  try {
    const user = await requireActionUser();
    const prisma = getPrisma();

    await prisma.$transaction(async tx => {
      const deleted = await tx.savedLink.deleteMany({
        where: { id: linkId, userId: user.id },
      });
      if (deleted.count === 0) {
        throw new Error('LINK_NOT_FOUND');
      }

      await tx.tag.deleteMany({
        where: {
          userId: user.id,
          linkTags: { none: {} },
        },
      });
    });

    revalidateLinkViews();
    return { success: true };
  } catch (error) {
    if (error instanceof Error && error.message === 'LINK_NOT_FOUND') {
      return { success: false, error: 'Saved link not found.' };
    }
    console.error('Delete link error:', error);
    return {
      success: false,
      error: 'Failed to delete link. Please try again.',
    };
  }
}
