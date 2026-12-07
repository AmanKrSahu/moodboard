'use server';

import { revalidatePath } from 'next/cache';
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

    const existing = await prisma.collection.findFirst({
      where: { id, userId: user.id },
      select: { id: true },
    });
    if (!existing) {
      return { success: false, error: 'Collection not found.' };
    }

    const duplicate = await prisma.collection.findFirst({
      where: {
        userId: user.id,
        id: { not: id },
        name: { equals: name, mode: 'insensitive' },
      },
      select: { id: true },
    });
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
): Promise<ActionResult<{ movedCount: number }>> {
  try {
    const user = await requireActionUser();
    const prisma = getPrisma();

    const result = await prisma.$transaction(async tx => {
      const target = await tx.collection.findFirst({
        where: { id, userId: user.id },
        select: { id: true, name: true },
      });

      if (!target) {
        throw new Error('NOT_FOUND');
      }

      const itemCount = await tx.savedLink.count({
        where: { collectionId: id, userId: user.id },
      });

      if (target.name.toLowerCase() === 'uncategorized') {
        if (itemCount > 0) {
          throw new Error('UNCATEGORIZED_HAS_ITEMS');
        }
        await tx.collection.delete({ where: { id } });
        return { movedCount: 0 };
      }

      let movedCount = 0;
      if (itemCount > 0) {
        let uncategorized = await tx.collection.findFirst({
          where: {
            userId: user.id,
            name: { equals: 'uncategorized', mode: 'insensitive' },
          },
          select: { id: true },
        });

        if (!uncategorized) {
          uncategorized = await tx.collection.create({
            data: {
              userId: user.id,
              name: 'Uncategorized',
              description: 'Quick captures and links waiting to be organized.',
              icon: 'Inbox',
              color: '#64748B',
            },
            select: { id: true },
          });
        }

        const moveRes = await tx.savedLink.updateMany({
          where: { collectionId: id, userId: user.id },
          data: { collectionId: uncategorized.id },
        });
        movedCount = moveRes.count;
      }

      await tx.collection.delete({ where: { id } });
      return { movedCount };
    });

    revalidateAllViews();
    return { success: true, data: result };
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'NOT_FOUND') {
        return { success: false, error: 'Collection not found.' };
      }
      if (error.message === 'UNCATEGORIZED_HAS_ITEMS') {
        return {
          success: false,
          error:
            'Cannot delete Uncategorized while it still contains links. Move those links to another collection first.',
        };
      }
    }
    console.error('Delete collection error:', error);
    return {
      success: false,
      error: 'Failed to delete collection. Please try again.',
    };
  }
}
