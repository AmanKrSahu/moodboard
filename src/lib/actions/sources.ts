'use server';

import { revalidatePath } from 'next/cache';
import { getPrisma, getPrismaErrorCode } from '@/lib/db/prisma';
import { requireActionUser } from '@/lib/auth/session';
import { sourceSchema, type SourceInput } from '@/lib/validations/source';
import type { ActionResult } from '@/lib/actions/auth';

function revalidateSourceViews() {
  revalidatePath('/settings');
  revalidatePath('/dashboard');
  revalidatePath('/library');
  revalidatePath('/collections');
  revalidatePath('/favorites');
  revalidatePath('/tasks');
}

function normalizeDomains(raw?: string | null): string {
  if (!raw) return '';
  return Array.from(
    new Set(
      raw
        .split(/[,\s]+/)
        .map(part =>
          part
            .trim()
            .toLowerCase()
            .replace(/^https?:\/\//, '')
            .replace(/^www\./, '')
            .replace(/\/+$/, '')
        )
        .filter(Boolean)
    )
  ).join(',');
}

export async function createSourceAction(
  input: SourceInput
): Promise<ActionResult<{ id: string }>> {
  const parsed = sourceSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? 'Invalid source details.',
    };
  }

  try {
    const user = await requireActionUser();
    const prisma = getPrisma();
    const { name, sourceType, domains, icon, color } = parsed.data;

    const duplicate = await prisma.source.findFirst({
      where: {
        userId: user.id,
        name: { equals: name, mode: 'insensitive' },
      },
      select: { id: true },
    });

    if (duplicate) {
      return {
        success: false,
        error: 'You already have a source with this name.',
      };
    }

    const created = await prisma.source.create({
      data: {
        userId: user.id,
        name,
        sourceType: sourceType ?? null,
        domains: normalizeDomains(domains),
        icon: icon || 'Globe',
        color,
      },
      select: { id: true },
    });

    revalidateSourceViews();
    return { success: true, data: { id: created.id } };
  } catch (error) {
    const code = getPrismaErrorCode(error);
    if (code === 'P2002' || code === '23505') {
      return {
        success: false,
        error: 'You already have a source with this name.',
      };
    }
    console.error('Create source error:', error);
    return {
      success: false,
      error: 'Failed to create source. Please try again.',
    };
  }
}

export async function updateSourceAction(id: string, input: SourceInput): Promise<ActionResult> {
  const parsed = sourceSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? 'Invalid source details.',
    };
  }

  try {
    const user = await requireActionUser();
    const prisma = getPrisma();
    const { name, sourceType, domains, icon, color } = parsed.data;

    const [existing, duplicate] = await Promise.all([
      prisma.source.findFirst({
        where: { id, userId: user.id },
        select: { id: true },
      }),
      prisma.source.findFirst({
        where: {
          userId: user.id,
          id: { not: id },
          name: { equals: name, mode: 'insensitive' },
        },
        select: { id: true },
      }),
    ]);

    if (!existing) {
      return { success: false, error: 'Source not found.' };
    }
    if (duplicate) {
      return {
        success: false,
        error: 'You already have another source with this name.',
      };
    }

    await prisma.source.update({
      where: { id },
      data: {
        name,
        sourceType: sourceType ?? null,
        domains: normalizeDomains(domains),
        icon: icon || 'Globe',
        color,
      },
    });

    revalidateSourceViews();
    return { success: true };
  } catch (error) {
    const code = getPrismaErrorCode(error);
    if (code === 'P2002' || code === '23505') {
      return {
        success: false,
        error: 'You already have another source with this name.',
      };
    }
    console.error('Update source error:', error);
    return {
      success: false,
      error: 'Failed to update source. Please try again.',
    };
  }
}

export async function deleteSourceAction(
  id: string
): Promise<ActionResult<{ unlinkedCount: number }>> {
  try {
    const user = await requireActionUser();
    const prisma = getPrisma();

    const target = await prisma.source.findFirst({
      where: { id, userId: user.id },
      select: {
        id: true,
        _count: { select: { savedLinks: true } },
      },
    });

    if (!target) {
      return { success: false, error: 'Source not found.' };
    }

    await prisma.source.delete({ where: { id } });

    revalidateSourceViews();
    return { success: true, data: { unlinkedCount: target._count.savedLinks } };
  } catch (error) {
    console.error('Delete source error:', error);
    return {
      success: false,
      error: 'Failed to delete source. Please try again.',
    };
  }
}
