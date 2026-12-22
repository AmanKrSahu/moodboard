'use server';

import { revalidatePath } from 'next/cache';
import type { Prisma } from '@/generated/prisma/client';
import { getPrisma, getPrismaErrorCode } from '@/lib/db/prisma';
import { requireActionUser } from '@/lib/auth/session';
import { collectionSchema, type CollectionInput } from '@/lib/validations/collection';
import type { ActionResult } from '@/lib/actions/auth';

function revalidateAllViews() {
  revalidatePath('/dashboard');
  revalidatePath('/collections');
  revalidatePath('/library');
  revalidatePath('/favorites');
  revalidatePath('/tasks');
}

export async function createCollectionAction(
  input: CollectionInput
): Promise<ActionResult<{ id: string }>> {
  const parsed = collectionSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? 'Invalid collection details.',
    };
  }

  try {
    const user = await requireActionUser();
    const prisma = getPrisma();
    const { name, description, icon, color } = parsed.data;

    const duplicate = await prisma.collection.findFirst({
      where: {
        userId: user.id,
        name: { equals: name, mode: 'insensitive' },
      },
      select: { id: true },
    });

    if (duplicate) {
      return {
        success: false,
        error: 'You already have a collection with this name.',
      };
    }

    const created = await prisma.collection.create({
      data: {
        userId: user.id,
        name,
        description: description || null,
        icon: icon || 'LibraryBig',
        color,
      },
      select: { id: true },
    });

    revalidateAllViews();
    return { success: true, data: { id: created.id } };
  } catch (error) {
    const code = getPrismaErrorCode(error);
    if (code === 'P2002' || code === '23505') {
      return {
        success: false,
        error: 'You already have a collection with this name.',
      };
    }
    console.error('Create collection error:', error);
    return {
      success: false,
      error: 'Failed to create collection. Please try again.',
    };
  }
}

export async function updateCollectionAction(
  id: string,
  input: CollectionInput
): Promise<ActionResult> {
  const parsed = collectionSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? 'Invalid collection details.',
    };
  }

  try {
    const user = await requireActionUser();
    const prisma = getPrisma();
    const { name, description, icon, color } = parsed.data;

    const [existing, duplicate] = await Promise.all([
      prisma.collection.findFirst({
        where: { id, userId: user.id },
        select: { id: true },
      }),
      prisma.collection.findFirst({
        where: {
          userId: user.id,
          id: { not: id },
          name: { equals: name, mode: 'insensitive' },
        },
        select: { id: true },
      }),
    ]);

    if (!existing) {
      return { success: false, error: 'Collection not found.' };
    }
    if (duplicate) {
      return {
        success: false,
        error: 'You already have another collection with this name.',
      };
    }

    await prisma.collection.update({
      where: { id },
      data: {
        name,
        description: description || null,
        icon: icon || 'LibraryBig',
        color,
      },
    });

    revalidateAllViews();
    revalidatePath(`/collections/${id}`);
    return { success: true };
  } catch (error) {
    const code = getPrismaErrorCode(error);
    if (code === 'P2002' || code === '23505') {
      return {
        success: false,
        error: 'You already have another collection with this name.',
      };
    }
    console.error('Update collection error:', error);
    return {
      success: false,
      error: 'Failed to update collection. Please try again.',
    };
  }
}

export async function deleteCollectionAction(
  id: string
): Promise<ActionResult<{ movedCount: number; removedFromCount?: number }>> {
  try {
    const user = await requireActionUser();
    const prisma = getPrisma();

    const [target, existingUncategorized, memberLinks] = await Promise.all([
      prisma.collection.findFirst({
        where: { id, userId: user.id },
        select: { id: true, name: true },
      }),
      prisma.collection.findFirst({
        where: {
          userId: user.id,
          name: { equals: 'uncategorized', mode: 'insensitive' },
        },
        select: { id: true },
      }),
      prisma.savedLink.findMany({
        where: {
          userId: user.id,
          OR: [{ collectionId: id }, { linkCollections: { some: { collectionId: id } } }],
        },
        select: {
          id: true,
          collectionId: true,
          linkCollections: {
            select: { collectionId: true },
            orderBy: { createdAt: 'asc' },
          },
        },
      }),
    ]);

    if (!target) {
      return { success: false, error: 'Collection not found.' };
    }

    if (target.name.toLowerCase() === 'uncategorized') {
      if (memberLinks.length > 0) {
        return {
          success: false,
          error:
            'Cannot delete Uncategorized while it still contains links. Move those links to another collection first.',
        };
      }
      await prisma.collection.delete({ where: { id } });
      revalidateAllViews();
      return { success: true, data: { movedCount: 0, removedFromCount: 0 } };
    }

    if (memberLinks.length === 0) {
      await prisma.collection.delete({ where: { id } });
      revalidateAllViews();
      return { success: true, data: { movedCount: 0, removedFromCount: 0 } };
    }

    const soloLinks: Array<{ id: string }> = [];
    const primaryReassigns: Array<{ id: string; nextPrimaryId: string }> = [];
    let removedFromCount = 0;

    for (const link of memberLinks) {
      const otherCollectionIds = Array.from(
        new Set(link.linkCollections.map(lc => lc.collectionId).filter(cid => cid !== id))
      );
      if (otherCollectionIds.length === 0) {
        soloLinks.push({ id: link.id });
      } else {
        removedFromCount += 1;
        if (link.collectionId === id) {
          primaryReassigns.push({ id: link.id, nextPrimaryId: otherCollectionIds[0] });
        }
      }
    }

    const txOps: Prisma.PrismaPromise<unknown>[] = [];

    if (soloLinks.length > 0) {
      const uncategorized =
        existingUncategorized ??
        (await prisma.collection.create({
          data: {
            userId: user.id,
            name: 'Uncategorized',
            description: 'Quick captures and links waiting to be organized.',
            icon: 'Inbox',
            color: '#64748B',
          },
          select: { id: true },
        }));

      const soloIds = soloLinks.map(l => l.id);
      txOps.push(
        prisma.savedLink.updateMany({
          where: { id: { in: soloIds }, userId: user.id },
          data: { collectionId: uncategorized.id },
        }),
        prisma.linkCollection.createMany({
          data: soloIds.map(linkId => ({ linkId, collectionId: uncategorized.id })),
          skipDuplicates: true,
        })
      );
    }

    for (const reassign of primaryReassigns) {
      txOps.push(
        prisma.savedLink.update({
          where: { id: reassign.id },
          data: { collectionId: reassign.nextPrimaryId },
        })
      );
    }

    txOps.push(prisma.collection.delete({ where: { id } }));
    await prisma.$transaction(txOps);

    revalidateAllViews();
    return {
      success: true,
      data: { movedCount: soloLinks.length, removedFromCount },
    };
  } catch (error) {
    console.error('Delete collection error:', error);
    return {
      success: false,
      error: 'Failed to delete collection. Please try again.',
    };
  }
}
