'use server';

import { revalidatePath } from 'next/cache';
import type { Prisma, PrismaClient } from '@/generated/prisma/client';
import { getPrisma, getPrismaErrorCode, isUuid } from '@/lib/db/prisma';
import { requireActionUser } from '@/lib/auth/session';
import {
  createLinkSchema,
  setLinkCollectionsSchema,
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

function normalizeCollectionIds(collectionId?: string, collectionIds?: string[]): string[] {
  const source =
    Array.isArray(collectionIds) && collectionIds.length > 0
      ? collectionIds
      : collectionId
        ? [collectionId]
        : [];
  return Array.from(new Set(source));
}

function normalizeTagNames(rawTags: string[]): string[] {
  return Array.from(
    new Set(rawTags.map(t => t.trim().toLowerCase()).filter(t => t.length > 0 && t.length <= 32))
  ).slice(0, 15);
}

async function findMatchingTags(
  prisma: PrismaClient,
  userId: string,
  normalizedTags: string[]
): Promise<Array<{ id: string; name: string }>> {
  if (normalizedTags.length === 0) {
    return [];
  }
  return prisma.tag.findMany({
    where: {
      userId,
      name: { in: normalizedTags, mode: 'insensitive' },
    },
    select: { id: true, name: true },
  });
}

async function resolveTagIds(
  prisma: PrismaClient,
  userId: string,
  normalizedTags: string[],
  existingTags: Array<{ id: string; name: string }>
): Promise<string[]> {
  if (normalizedTags.length === 0) {
    return [];
  }

  const existingByName = new Map<string, string>();
  for (const tag of existingTags) {
    const key = tag.name.trim().toLowerCase();
    if (!existingByName.has(key)) {
      existingByName.set(key, tag.id);
    }
  }

  const missingNames = normalizedTags.filter(name => !existingByName.has(name));
  const createdIds =
    missingNames.length > 0
      ? (
          await prisma.tag.createManyAndReturn({
            data: missingNames.map(name => ({ userId, name })),
            select: { id: true },
          })
        ).map(tag => tag.id)
      : [];

  const resolvedIds = new Set<string>();
  for (const name of normalizedTags) {
    const id = existingByName.get(name);
    if (id) resolvedIds.add(id);
  }
  for (const id of createdIds) {
    resolvedIds.add(id);
  }
  return Array.from(resolvedIds);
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

  const sourceId = parsed.data.sourceId ?? null;
  const resolvedCollectionIds = normalizeCollectionIds(
    parsed.data.collectionId,
    parsed.data.collectionIds
  );
  if (resolvedCollectionIds.length === 0 || resolvedCollectionIds.some(cid => !isUuid(cid))) {
    return { success: false, error: 'Selected collection was not found.' };
  }
  if (sourceId && !isUuid(sourceId)) {
    return { success: false, error: 'Selected source was not found.' };
  }
  const primaryCollectionId = resolvedCollectionIds[0];

  const normalizedTags = parsed.data.tags ? normalizeTagNames(parsed.data.tags) : [];

  let currentUserId: string | null = null;
  try {
    const user = await requireActionUser();
    currentUserId = user.id;
    const prisma = getPrisma();

    // Run independent validation reads and tag lookup in parallel (1 RTT)
    // without opening an interactive transaction (avoids P2028 on cold Neon WS connections).
    const [validCols, src, existingTags] = await Promise.all([
      prisma.collection.findMany({
        where: { id: { in: resolvedCollectionIds }, userId: user.id },
        select: { id: true },
      }),
      sourceId
        ? prisma.source.findFirst({
            where: { id: sourceId, userId: user.id },
            select: { id: true },
          })
        : Promise.resolve(null),
      findMatchingTags(prisma, user.id, normalizedTags),
    ]);

    if (validCols.length !== resolvedCollectionIds.length) {
      return { success: false, error: 'Selected collection was not found.' };
    }
    if (sourceId && !src) {
      return { success: false, error: 'Selected source was not found.' };
    }

    const tagIds = await resolveTagIds(prisma, user.id, normalizedTags, existingTags);

    // Atomic single-statement write with nested linkCollections and linkTags creation.
    const created = await prisma.savedLink.create({
      data: {
        userId: user.id,
        collectionId: primaryCollectionId,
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
        linkCollections: {
          createMany: {
            data: resolvedCollectionIds.map(cid => ({ collectionId: cid })),
            skipDuplicates: true,
          },
        },
        ...(tagIds.length > 0
          ? {
              linkTags: {
                createMany: {
                  data: tagIds.map(tagId => ({ tagId })),
                  skipDuplicates: true,
                },
              },
            }
          : {}),
      },
      select: { id: true },
    });

    revalidateLinkViews(created.id, resolvedCollectionIds);
    return { success: true, data: { id: created.id } };
  } catch (error) {
    const code = getPrismaErrorCode(error);
    if (code === 'P2002' || code === '23505') {
      const existing = currentUserId
        ? await getPrisma()
            .savedLink.findFirst({
              where: { userId: currentUserId, url: normalized.normalizedUrl },
              select: { id: true },
            })
            .catch(() => null)
        : null;
      return {
        success: false,
        code: 'DUPLICATE_URL',
        ...(existing ? { existingLinkId: existing.id } : {}),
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
    collectionIds,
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

  const shouldUpdateCollections = collectionIds !== undefined || collectionId !== undefined;
  const nextCollectionIds = shouldUpdateCollections
    ? normalizeCollectionIds(collectionId, collectionIds)
    : [];

  if (!isUuid(id)) {
    return { success: false, error: 'Saved link not found.' };
  }
  if (
    shouldUpdateCollections &&
    (nextCollectionIds.length === 0 || nextCollectionIds.some(cid => !isUuid(cid)))
  ) {
    return { success: false, error: 'Selected collection was not found.' };
  }
  if (sourceId && !isUuid(sourceId)) {
    return { success: false, error: 'Selected source was not found.' };
  }

  const normalizedTags = tags !== undefined ? normalizeTagNames(tags) : [];

  try {
    const user = await requireActionUser();
    const prisma = getPrisma();

    // Run independent ownership checks and existing tag lookup in parallel (1 RTT).
    const [existing, validCols, src, existingTags] = await Promise.all([
      prisma.savedLink.findFirst({
        where: { id, userId: user.id },
        select: {
          id: true,
          collectionId: true,
          linkCollections: { select: { collectionId: true } },
        },
      }),
      shouldUpdateCollections
        ? prisma.collection.findMany({
            where: { id: { in: nextCollectionIds }, userId: user.id },
            select: { id: true },
          })
        : Promise.resolve([]),
      sourceId
        ? prisma.source.findFirst({
            where: { id: sourceId, userId: user.id },
            select: { id: true },
          })
        : Promise.resolve(null),
      tags !== undefined ? findMatchingTags(prisma, user.id, normalizedTags) : Promise.resolve([]),
    ]);

    if (!existing) {
      return { success: false, error: 'Saved link not found.' };
    }
    if (shouldUpdateCollections && validCols.length !== nextCollectionIds.length) {
      return { success: false, error: 'Selected collection was not found.' };
    }
    if (sourceId && !src) {
      return { success: false, error: 'Selected source was not found.' };
    }

    const primaryCollectionId = shouldUpdateCollections ? nextCollectionIds[0] : undefined;
    const primaryChanged =
      primaryCollectionId !== undefined && primaryCollectionId !== existing.collectionId;
    const keptExistingPrimary =
      shouldUpdateCollections && nextCollectionIds.includes(existing.collectionId);
    const nextPinned =
      isPinned !== undefined
        ? isPinned
        : primaryChanged && !keptExistingPrimary
          ? false
          : undefined;

    const updateData: Prisma.SavedLinkUncheckedUpdateInput = {
      ...(normalizedUrl !== undefined ? { url: normalizedUrl } : {}),
      ...(detectedPlatform !== undefined ? { platform: detectedPlatform } : {}),
      ...(detectedSourceType !== undefined ? { sourceType: detectedSourceType } : {}),
      ...(sourceId !== undefined ? { sourceId } : {}),
      ...(primaryCollectionId !== undefined ? { collectionId: primaryCollectionId } : {}),
      ...(title !== undefined ? { title: title || null } : {}),
      ...(description !== undefined ? { description: description || null } : {}),
      ...(safeThumbnail !== undefined ? { thumbnailUrl: safeThumbnail } : {}),
      ...(notes !== undefined ? { notes: notes || null } : {}),
      ...(isFavorite !== undefined ? { isFavorite } : {}),
      ...(nextPinned !== undefined ? { isPinned: nextPinned } : {}),
    };

    const txOps: Prisma.PrismaPromise<unknown>[] = [
      prisma.savedLink.update({
        where: { id },
        data: updateData,
      }),
    ];

    if (shouldUpdateCollections) {
      txOps.push(
        prisma.linkCollection.deleteMany({
          where: { linkId: id, collectionId: { notIn: nextCollectionIds } },
        }),
        prisma.linkCollection.createMany({
          data: nextCollectionIds.map(cid => ({ linkId: id, collectionId: cid })),
          skipDuplicates: true,
        })
      );
    }

    if (tags !== undefined) {
      const tagIds = await resolveTagIds(prisma, user.id, normalizedTags, existingTags);
      if (tagIds.length === 0) {
        txOps.push(
          prisma.linkTag.deleteMany({
            where: { linkId: id },
          })
        );
      } else {
        txOps.push(
          prisma.linkTag.deleteMany({
            where: { linkId: id, tagId: { notIn: tagIds } },
          }),
          prisma.linkTag.createMany({
            data: tagIds.map(tagId => ({ linkId: id, tagId })),
            skipDuplicates: true,
          })
        );
      }
    }

    if (txOps.length === 1) {
      await txOps[0];
    } else {
      await prisma.$transaction(txOps);
    }

    const touchedCollectionIds = [
      existing.collectionId,
      ...existing.linkCollections.map(lc => lc.collectionId),
      ...nextCollectionIds,
    ];
    revalidateLinkViews(id, touchedCollectionIds);
    return { success: true };
  } catch (error) {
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

  if (!isUuid(parsed.data.id)) {
    return { success: false, error: 'Saved link not found.' };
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

export async function setLinkCollectionsAction(
  linkId: string,
  collectionIds: string[]
): Promise<ActionResult> {
  const parsed = setLinkCollectionsSchema.safeParse({ id: linkId, collectionIds });
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? 'Please select at least one collection.',
    };
  }

  const nextCollectionIds = Array.from(new Set(parsed.data.collectionIds));
  if (!isUuid(linkId)) {
    return { success: false, error: 'Saved link not found.' };
  }
  if (nextCollectionIds.some(cid => !isUuid(cid))) {
    return { success: false, error: 'Selected collection was not found.' };
  }

  try {
    const user = await requireActionUser();
    const prisma = getPrisma();

    const [existing, validCols] = await Promise.all([
      prisma.savedLink.findFirst({
        where: { id: linkId, userId: user.id },
        select: {
          id: true,
          collectionId: true,
          linkCollections: { select: { collectionId: true } },
        },
      }),
      prisma.collection.findMany({
        where: { id: { in: nextCollectionIds }, userId: user.id },
        select: { id: true },
      }),
    ]);

    if (!existing) {
      return { success: false, error: 'Saved link not found.' };
    }
    if (validCols.length !== nextCollectionIds.length) {
      return { success: false, error: 'One or more selected collections were not found.' };
    }

    const primaryCollectionId = nextCollectionIds[0];
    const keptExistingPrimary = nextCollectionIds.includes(existing.collectionId);

    await prisma.$transaction([
      prisma.savedLink.update({
        where: { id: existing.id },
        data: {
          collectionId: primaryCollectionId,
          ...(!keptExistingPrimary ? { isPinned: false } : {}),
        },
      }),
      prisma.linkCollection.deleteMany({
        where: { linkId: existing.id, collectionId: { notIn: nextCollectionIds } },
      }),
      prisma.linkCollection.createMany({
        data: nextCollectionIds.map(cid => ({ linkId: existing.id, collectionId: cid })),
        skipDuplicates: true,
      }),
    ]);

    revalidateLinkViews(linkId, [
      existing.collectionId,
      ...existing.linkCollections.map(lc => lc.collectionId),
      ...nextCollectionIds,
    ]);
    return { success: true };
  } catch (error) {
    console.error('Set link collections error:', error);
    return {
      success: false,
      error: 'Failed to update collections. Please try again.',
    };
  }
}

export async function moveLinkCollectionAction(
  linkId: string,
  collectionId: string
): Promise<ActionResult> {
  return setLinkCollectionsAction(linkId, [collectionId]);
}

export async function toggleFavoriteLinkAction(
  linkId: string
): Promise<ActionResult<{ isFavorite: boolean }>> {
  if (!isUuid(linkId)) {
    return { success: false, error: 'Saved link not found.' };
  }

  try {
    const user = await requireActionUser();
    const prisma = getPrisma();

    const rows = await prisma.$queryRaw<Array<{ isFavorite: boolean; collectionId: string }>>`
      UPDATE saved_links
      SET is_favorite = NOT is_favorite, updated_at = NOW()
      WHERE id = ${linkId}::uuid AND user_id = ${user.id}::uuid
      RETURNING is_favorite AS "isFavorite", collection_id AS "collectionId"
    `;

    const updated = rows[0];
    if (!updated) {
      return { success: false, error: 'Saved link not found.' };
    }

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
  if (!isUuid(linkId)) {
    return { success: false, error: 'Saved link not found.' };
  }

  try {
    const user = await requireActionUser();
    const prisma = getPrisma();

    const rows = await prisma.$queryRaw<Array<{ isPinned: boolean; collectionId: string }>>`
      UPDATE saved_links
      SET is_pinned = NOT is_pinned, updated_at = NOW()
      WHERE id = ${linkId}::uuid AND user_id = ${user.id}::uuid
      RETURNING is_pinned AS "isPinned", collection_id AS "collectionId"
    `;

    const updated = rows[0];
    if (!updated) {
      return { success: false, error: 'Saved link not found.' };
    }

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
  if (!isUuid(linkId)) {
    return { success: false, error: 'Saved link not found.' };
  }

  try {
    const user = await requireActionUser();
    const prisma = getPrisma();

    const deleted = await prisma.savedLink.deleteMany({
      where: { id: linkId, userId: user.id },
    });
    if (deleted.count === 0) {
      return { success: false, error: 'Saved link not found.' };
    }

    await prisma.tag.deleteMany({
      where: {
        userId: user.id,
        linkTags: { none: {} },
      },
    });

    revalidateLinkViews();
    return { success: true };
  } catch (error) {
    console.error('Delete link error:', error);
    return {
      success: false,
      error: 'Failed to delete link. Please try again.',
    };
  }
}
