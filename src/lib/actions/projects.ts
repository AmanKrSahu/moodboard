'use server';

import { revalidatePath } from 'next/cache';
import { getPrisma, getPrismaErrorCode } from '@/lib/db/prisma';
import { ensureMiscellaneousProject } from '@/lib/db/projects';
import { requireActionUser } from '@/lib/auth/session';
import { projectSchema, projectStatusSchema, type ProjectInput } from '@/lib/validations/project';
import { isAutoProjectStatus, validateProjectStatusChange } from '@/lib/utils/status';
import { DEFAULT_PROJECT_NAME } from '@/constants/projects.constant';
import type { ActionResult } from '@/lib/actions/auth';
import type { ProjectStatus } from '@/types';

function revalidateProjectViews(projectId?: string) {
  revalidatePath('/dashboard');
  revalidatePath('/projects');
  revalidatePath('/tasks');
  if (projectId) {
    revalidatePath(`/projects/${projectId}`);
  }
}

export async function createProjectAction(
  input: ProjectInput
): Promise<ActionResult<{ id: string }>> {
  const parsed = projectSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? 'Invalid project details.',
    };
  }

  try {
    const user = await requireActionUser();
    const prisma = getPrisma();
    const { name, description, icon, color, status, startDate, dueDate } = parsed.data;

    const duplicate = await prisma.project.findFirst({
      where: {
        userId: user.id,
        name: { equals: name, mode: 'insensitive' },
      },
      select: { id: true },
    });

    if (duplicate) {
      return {
        success: false,
        error: 'You already have a project with this name.',
      };
    }

    const parsedStartDate = startDate && startDate.trim() !== '' ? new Date(startDate) : null;
    const parsedDueDate = dueDate && dueDate.trim() !== '' ? new Date(dueDate) : null;

    const isDefaultName = name.trim().toLowerCase() === DEFAULT_PROJECT_NAME.toLowerCase();
    if (!parsedStartDate && !isDefaultName) {
      return { success: false, error: 'Start date is required.' };
    }

    const statusCheck = validateProjectStatusChange({
      requestedStatus: status,
      existingStatus: null,
      startDate: parsedStartDate,
      dueDate: parsedDueDate,
      isDefault: isDefaultName,
    });
    if (!statusCheck.ok) {
      return { success: false, error: statusCheck.error };
    }

    const created = await prisma.project.create({
      data: {
        userId: user.id,
        name,
        description: description || null,
        icon: icon || 'FolderBookmark',
        color,
        status: statusCheck.status,
        startDate: parsedStartDate,
        dueDate: parsedDueDate,
      },
      select: { id: true },
    });

    revalidateProjectViews();
    return { success: true, data: { id: created.id } };
  } catch (error) {
    const code = getPrismaErrorCode(error);
    if (code === 'P2002' || code === '23505') {
      return {
        success: false,
        error: 'You already have a project with this name.',
      };
    }
    console.error('Create project error:', error);
    return {
      success: false,
      error: 'Failed to create project. Please try again.',
    };
  }
}

export async function updateProjectAction(id: string, input: ProjectInput): Promise<ActionResult> {
  const parsed = projectSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? 'Invalid project details.',
    };
  }

  try {
    const user = await requireActionUser();
    const prisma = getPrisma();
    const { name, description, icon, color, status, startDate, dueDate } = parsed.data;

    const [existing, duplicate] = await Promise.all([
      prisma.project.findFirst({
        where: { id, userId: user.id },
        select: { id: true, isDefault: true, name: true, status: true },
      }),
      prisma.project.findFirst({
        where: {
          userId: user.id,
          id: { not: id },
          name: { equals: name, mode: 'insensitive' },
        },
        select: { id: true },
      }),
    ]);
    if (!existing) {
      return { success: false, error: 'Project not found.' };
    }

    const isBuiltIn =
      existing.isDefault || existing.name.toLowerCase() === DEFAULT_PROJECT_NAME.toLowerCase();
    const effectiveName = isBuiltIn ? DEFAULT_PROJECT_NAME : name;

    if (!isBuiltIn && duplicate) {
      return {
        success: false,
        error: 'You already have another project with this name.',
      };
    }

    const parsedStartDate = startDate && startDate.trim() !== '' ? new Date(startDate) : null;
    const parsedDueDate = dueDate && dueDate.trim() !== '' ? new Date(dueDate) : null;

    if (!isBuiltIn && !parsedStartDate) {
      return { success: false, error: 'Start date is required.' };
    }

    const statusCheck = validateProjectStatusChange({
      requestedStatus: status,
      existingStatus: existing.status as ProjectStatus,
      startDate: parsedStartDate,
      dueDate: parsedDueDate,
      isDefault: isBuiltIn,
    });
    if (!statusCheck.ok) {
      return { success: false, error: statusCheck.error };
    }

    await prisma.project.update({
      where: { id },
      data: {
        name: effectiveName,
        description: description || null,
        icon: icon || (isBuiltIn ? 'Inbox' : 'FolderBookmark'),
        color,
        status: statusCheck.status,
        startDate: parsedStartDate,
        dueDate: parsedDueDate,
      },
    });

    revalidateProjectViews(id);
    return { success: true };
  } catch (error) {
    const code = getPrismaErrorCode(error);
    if (code === 'P2002' || code === '23505') {
      return {
        success: false,
        error: 'You already have another project with this name.',
      };
    }
    console.error('Update project error:', error);
    return {
      success: false,
      error: 'Failed to update project. Please try again.',
    };
  }
}

export async function updateProjectStatusAction(
  id: string,
  status: ProjectStatus
): Promise<ActionResult> {
  const parsed = projectStatusSchema.safeParse(status);
  if (!parsed.success) {
    return { success: false, error: 'Invalid project status.' };
  }

  if (isAutoProjectStatus(parsed.data)) {
    return {
      success: false,
      error: 'At Risk and Not Started are managed automatically based on start and target dates.',
    };
  }

  try {
    const user = await requireActionUser();
    const prisma = getPrisma();

    const existing = await prisma.project.findFirst({
      where: { id, userId: user.id },
      select: {
        id: true,
        name: true,
        isDefault: true,
        status: true,
        startDate: true,
        dueDate: true,
      },
    });
    if (!existing) {
      return { success: false, error: 'Project not found.' };
    }

    const isBuiltIn =
      existing.isDefault || existing.name.toLowerCase() === DEFAULT_PROJECT_NAME.toLowerCase();
    const statusCheck = validateProjectStatusChange({
      requestedStatus: parsed.data,
      existingStatus: existing.status as ProjectStatus,
      startDate: existing.startDate,
      dueDate: existing.dueDate,
      isDefault: isBuiltIn,
    });
    if (!statusCheck.ok) {
      return { success: false, error: statusCheck.error };
    }

    const updated = await prisma.project.updateMany({
      where: { id, userId: user.id },
      data: { status: statusCheck.status },
    });
    if (updated.count === 0) {
      return { success: false, error: 'Project not found.' };
    }

    revalidateProjectViews(id);
    return { success: true };
  } catch (error) {
    console.error('Update project status error:', error);
    return { success: false, error: 'Failed to update project status.' };
  }
}

export async function deleteProjectAction(
  id: string
): Promise<ActionResult<{ movedCount: number }>> {
  try {
    const user = await requireActionUser();
    const prisma = getPrisma();

    const result = await prisma.$transaction(async tx => {
      const target = await tx.project.findFirst({
        where: { id, userId: user.id },
        select: { id: true, name: true, isDefault: true },
      });

      if (!target) {
        throw new Error('NOT_FOUND');
      }

      if (
        target.isDefault ||
        target.name.trim().toLowerCase() === DEFAULT_PROJECT_NAME.toLowerCase()
      ) {
        throw new Error('CANNOT_DELETE_DEFAULT');
      }

      const taskCount = await tx.task.count({
        where: { projectId: id, userId: user.id },
      });

      let movedCount = 0;
      if (taskCount > 0) {
        const misc = await ensureMiscellaneousProject(tx, user.id);
        const moveRes = await tx.task.updateMany({
          where: { projectId: id, userId: user.id },
          data: { projectId: misc.id },
        });
        movedCount = moveRes.count;
      }

      await tx.project.delete({ where: { id } });
      return { movedCount };
    });

    revalidateProjectViews();
    return { success: true, data: result };
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'NOT_FOUND') {
        return { success: false, error: 'Project not found.' };
      }
      if (error.message === 'CANNOT_DELETE_DEFAULT') {
        return {
          success: false,
          error: 'The built-in Miscellaneous project cannot be deleted.',
        };
      }
    }
    console.error('Delete project error:', error);
    return {
      success: false,
      error: 'Failed to delete project. Please try again.',
    };
  }
}
