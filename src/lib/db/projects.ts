import type { Prisma, PrismaClient } from '@/generated/prisma/client';
import { DEFAULT_PROJECT_NAME } from '@/constants/projects.constant';
import { getPrismaErrorCode } from '@/lib/db/prisma';

type DbClient = PrismaClient | Prisma.TransactionClient;

export async function ensureMiscellaneousProject(db: DbClient, userId: string) {
  const existing = await db.project.findFirst({
    where: {
      userId,
      OR: [{ isDefault: true }, { name: { equals: DEFAULT_PROJECT_NAME, mode: 'insensitive' } }],
    },
    orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
  });

  if (existing) {
    if (!existing.isDefault) {
      return db.project.update({
        where: { id: existing.id },
        data: { isDefault: true },
      });
    }
    return existing;
  }

  try {
    return await db.project.create({
      data: {
        userId,
        name: DEFAULT_PROJECT_NAME,
        description: 'Default project for general and unassigned tasks.',
        icon: 'Inbox',
        color: '#64748B',
        status: 'active',
        isDefault: true,
      },
    });
  } catch (error) {
    const code = getPrismaErrorCode(error);
    if (code === 'P2002' || code === '23505') {
      const created = await db.project.findFirst({
        where: {
          userId,
          OR: [
            { isDefault: true },
            { name: { equals: DEFAULT_PROJECT_NAME, mode: 'insensitive' } },
          ],
        },
      });
      if (created) return created;
    }
    throw error;
  }
}

export async function backfillOrphanTasksToProject(
  db: DbClient,
  userId: string,
  defaultProjectId: string
): Promise<number> {
  const res = await db.task.updateMany({
    where: { userId, projectId: null },
    data: { projectId: defaultProjectId },
  });
  return res.count;
}
