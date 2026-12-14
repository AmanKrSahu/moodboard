'use server';

import { revalidatePath } from 'next/cache';
import { getPrisma } from '@/lib/db/prisma';
import { ensureMiscellaneousProject } from '@/lib/db/projects';
import { requireActionUser } from '@/lib/auth/session';
import {
  createTaskSchema,
  taskStatusSchema,
  updateTaskSchema,
  type CreateTaskInput,
  type UpdateTaskInput,
} from '@/lib/validations/task';
import type { ActionResult } from '@/lib/actions/auth';
import type { TaskStatus } from '@/types';

function revalidateTaskViews(linkId?: string | null) {
  revalidatePath('/dashboard');
  revalidatePath('/projects');
  revalidatePath('/tasks');
  revalidatePath('/library');
  revalidatePath('/favorites');
  revalidatePath('/collections');
  if (linkId) {
    revalidatePath(`/library/${linkId}`);
  }
}

export async function createTaskAction(
  input: CreateTaskInput
): Promise<ActionResult<{ id: string }>> {
  const parsed = createTaskSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? 'Invalid task details.',
    };
  }

  try {
    const user = await requireActionUser();
    const prisma = getPrisma();
    const { title, description, projectId, linkId, status, priority, dueDate } = parsed.data;

    let resolvedProjectId = projectId ?? null;
    if (resolvedProjectId) {
      const project = await prisma.project.findFirst({
        where: { id: resolvedProjectId, userId: user.id },
        select: { id: true },
      });
      if (!project) {
        return { success: false, error: 'Selected project was not found.' };
      }
    } else {
      const miscProject = await ensureMiscellaneousProject(prisma, user.id);
      resolvedProjectId = miscProject.id;
    }

    if (linkId) {
      const link = await prisma.savedLink.findFirst({
        where: { id: linkId, userId: user.id },
        select: { id: true },
      });
      if (!link) {
        return { success: false, error: 'Selected source link was not found.' };
      }
    }

    const parsedDueDate = dueDate && dueDate.trim() !== '' ? new Date(dueDate) : null;
    const completedAt = status === 'done' ? new Date() : null;

    const created = await prisma.task.create({
      data: {
        userId: user.id,
        projectId: resolvedProjectId,
        linkId: linkId || null,
        title,
        description: description || null,
        status,
        priority,
        dueDate: parsedDueDate,
        completedAt,
      },
      select: { id: true },
    });

    revalidateTaskViews(linkId);
    return { success: true, data: { id: created.id } };
  } catch (error) {
    console.error('Create task error:', error);
    return {
      success: false,
      error: 'Failed to create task. Please try again.',
    };
  }
}

export async function updateTaskAction(input: UpdateTaskInput): Promise<ActionResult> {
  const parsed = updateTaskSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? 'Invalid task details.',
    };
  }

  try {
    const user = await requireActionUser();
    const prisma = getPrisma();

    const existing = await prisma.task.findFirst({
      where: { id: parsed.data.id, userId: user.id },
      select: { id: true, linkId: true, completedAt: true },
    });
    if (!existing) {
      return { success: false, error: 'Task not found.' };
    }

    if (parsed.data.linkId) {
      const link = await prisma.savedLink.findFirst({
        where: { id: parsed.data.linkId, userId: user.id },
        select: { id: true },
      });
      if (!link) {
        return { success: false, error: 'Selected source link was not found.' };
      }
    }

    let resolvedProjectId: string | undefined;
    if (parsed.data.projectId !== undefined) {
      if (parsed.data.projectId) {
        const project = await prisma.project.findFirst({
          where: { id: parsed.data.projectId, userId: user.id },
          select: { id: true },
        });
        if (!project) {
          return { success: false, error: 'Selected project was not found.' };
        }
        resolvedProjectId = project.id;
      } else {
        const miscProject = await ensureMiscellaneousProject(prisma, user.id);
        resolvedProjectId = miscProject.id;
      }
    }

    const completedAtUpdate =
      parsed.data.status !== undefined
        ? parsed.data.status === 'done'
          ? { completedAt: existing.completedAt ?? new Date() }
          : { completedAt: null }
        : {};

    await prisma.task.update({
      where: { id: existing.id },
      data: {
        ...(parsed.data.title !== undefined ? { title: parsed.data.title } : {}),
        ...(parsed.data.description !== undefined
          ? { description: parsed.data.description || null }
          : {}),
        ...(resolvedProjectId !== undefined ? { projectId: resolvedProjectId } : {}),
        ...(parsed.data.linkId !== undefined ? { linkId: parsed.data.linkId } : {}),
        ...(parsed.data.priority !== undefined ? { priority: parsed.data.priority } : {}),
        ...(parsed.data.dueDate !== undefined
          ? {
              dueDate:
                parsed.data.dueDate && parsed.data.dueDate.trim() !== ''
                  ? new Date(parsed.data.dueDate)
                  : null,
            }
          : {}),
        ...(parsed.data.status !== undefined ? { status: parsed.data.status } : {}),
        ...completedAtUpdate,
      },
    });

    revalidateTaskViews(parsed.data.linkId ?? existing.linkId);
    return { success: true };
  } catch (error) {
    console.error('Update task error:', error);
    return {
      success: false,
      error: 'Failed to update task. Please try again.',
    };
  }
}

export async function updateTaskStatusAction(
  taskId: string,
  status: TaskStatus
): Promise<ActionResult> {
  const parsed = taskStatusSchema.safeParse(status);
  if (!parsed.success) {
    return { success: false, error: 'Invalid task status.' };
  }

  try {
    const user = await requireActionUser();
    const prisma = getPrisma();

    const existing = await prisma.task.findFirst({
      where: { id: taskId, userId: user.id },
      select: { id: true, linkId: true, completedAt: true },
    });

    if (!existing) {
      return { success: false, error: 'Task not found.' };
    }

    await prisma.task.update({
      where: { id: existing.id },
      data: {
        status: parsed.data,
        completedAt: parsed.data === 'done' ? (existing.completedAt ?? new Date()) : null,
      },
    });

    revalidateTaskViews(existing.linkId);
    return { success: true };
  } catch (error) {
    console.error('Update task status error:', error);
    return {
      success: false,
      error: 'Failed to update task status.',
    };
  }
}

export async function deleteTaskAction(taskId: string): Promise<ActionResult> {
  try {
    const user = await requireActionUser();
    const prisma = getPrisma();

    const existing = await prisma.task.findFirst({
      where: { id: taskId, userId: user.id },
      select: { id: true, linkId: true },
    });

    if (!existing) {
      return { success: false, error: 'Task not found.' };
    }

    await prisma.task.delete({ where: { id: existing.id } });

    revalidateTaskViews(existing.linkId);
    return { success: true };
  } catch (error) {
    console.error('Delete task error:', error);
    return {
      success: false,
      error: 'Failed to delete task. Please try again.',
    };
  }
}
