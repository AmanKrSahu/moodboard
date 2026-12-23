'use server';

import { revalidatePath } from 'next/cache';
import { getPrisma, isUuid } from '@/lib/db/prisma';
import { ensureMiscellaneousProject } from '@/lib/db/projects';
import { requireActionUser } from '@/lib/auth/session';
import type { Prisma } from '@/generated/prisma/client';
import {
  createTaskSchema,
  taskStatusSchema,
  updateTaskSchema,
  type CreateTaskInput,
  type UpdateTaskInput,
} from '@/lib/validations/task';
import { isAutoTaskStatus, validateTaskStatusChange } from '@/lib/utils/status';
import type { ActionResult } from '@/lib/actions/auth';
import type { TaskStatus } from '@/types';

function revalidateTaskViews(linkIds?: Array<string | null | undefined>) {
  revalidatePath('/dashboard');
  revalidatePath('/projects');
  revalidatePath('/tasks');
  revalidatePath('/library');
  revalidatePath('/favorites');
  revalidatePath('/collections');
  if (!linkIds) return;
  for (const id of new Set(linkIds)) {
    if (id) {
      revalidatePath(`/library/${id}`);
    }
  }
}

function resolveRequestedLinkIds(linkIds?: string[], linkId?: string | null): string[] | undefined {
  if (linkIds !== undefined) {
    return Array.from(new Set(linkIds.filter(Boolean)));
  }
  if (linkId !== undefined) {
    return linkId ? [linkId] : [];
  }
  return undefined;
}

function resolveRequestedProjectIds(
  projectIds?: string[],
  projectId?: string | null
): string[] | undefined {
  if (projectIds !== undefined) {
    return Array.from(new Set(projectIds.filter(Boolean)));
  }
  if (projectId !== undefined) {
    return projectId ? [projectId] : [];
  }
  return undefined;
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
    const {
      title,
      description,
      projectId,
      projectIds,
      linkId,
      linkIds,
      status,
      priority,
      startDate,
      dueDate,
    } = parsed.data;
    const requestedProjectIds = resolveRequestedProjectIds(projectIds, projectId) ?? [];
    const nextLinkIds = resolveRequestedLinkIds(linkIds, linkId) ?? [];

    const [foundProjects, fallbackProject, foundLinks] = await Promise.all([
      requestedProjectIds.length > 0
        ? prisma.project.findMany({
            where: { id: { in: requestedProjectIds }, userId: user.id },
            select: { id: true },
          })
        : Promise.resolve([]),
      requestedProjectIds.length === 0
        ? ensureMiscellaneousProject(prisma, user.id)
        : Promise.resolve(null),
      nextLinkIds.length > 0
        ? prisma.savedLink.findMany({
            where: { id: { in: nextLinkIds }, userId: user.id },
            select: { id: true },
          })
        : Promise.resolve([]),
    ]);

    if (requestedProjectIds.length > 0 && foundProjects.length !== requestedProjectIds.length) {
      return {
        success: false,
        error:
          requestedProjectIds.length === 1
            ? 'Selected project was not found.'
            : 'One or more selected projects were not found.',
      };
    }
    if (requestedProjectIds.length === 0 && !fallbackProject) {
      return { success: false, error: 'Selected project was not found.' };
    }
    if (nextLinkIds.length > 0 && foundLinks.length !== nextLinkIds.length) {
      return {
        success: false,
        error:
          nextLinkIds.length === 1
            ? 'Selected source link was not found.'
            : 'One or more selected source links were not found.',
      };
    }

    const resolvedProjectIds =
      requestedProjectIds.length > 0 ? requestedProjectIds : [fallbackProject!.id];
    const primaryProjectId = resolvedProjectIds[0];
    const primaryLinkId = nextLinkIds[0] ?? null;

    const parsedStartDate = startDate && startDate.trim() !== '' ? new Date(startDate) : null;
    const parsedDueDate = dueDate && dueDate.trim() !== '' ? new Date(dueDate) : null;

    const statusCheck = validateTaskStatusChange({
      requestedStatus: status,
      existingStatus: null,
      startDate: parsedStartDate,
      dueDate: parsedDueDate,
    });
    if (!statusCheck.ok) {
      return { success: false, error: statusCheck.error };
    }
    const effectiveStatus = statusCheck.status;
    const completedAt = effectiveStatus === 'done' ? new Date() : null;

    const created = await prisma.task.create({
      data: {
        userId: user.id,
        projectId: primaryProjectId,
        linkId: primaryLinkId,
        title,
        description: description || null,
        status: effectiveStatus,
        priority,
        startDate: parsedStartDate,
        dueDate: parsedDueDate,
        completedAt,
        taskProjects: {
          create: resolvedProjectIds.map(id => ({ projectId: id })),
        },
        ...(nextLinkIds.length > 0
          ? {
              taskLinks: {
                create: nextLinkIds.map(id => ({ linkId: id })),
              },
            }
          : {}),
      },
      select: { id: true },
    });

    revalidateTaskViews(nextLinkIds);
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
    const requestedLinkIds = resolveRequestedLinkIds(parsed.data.linkIds, parsed.data.linkId);
    const requestedProjectIds = resolveRequestedProjectIds(
      parsed.data.projectIds,
      parsed.data.projectId
    );

    const [existing, foundLinks, foundProjects, fallbackProject] = await Promise.all([
      prisma.task.findFirst({
        where: { id: parsed.data.id, userId: user.id },
        select: {
          id: true,
          status: true,
          linkId: true,
          startDate: true,
          dueDate: true,
          completedAt: true,
          taskLinks: { select: { linkId: true } },
        },
      }),
      requestedLinkIds !== undefined && requestedLinkIds.length > 0
        ? prisma.savedLink.findMany({
            where: { id: { in: requestedLinkIds }, userId: user.id },
            select: { id: true },
          })
        : Promise.resolve([]),
      requestedProjectIds !== undefined && requestedProjectIds.length > 0
        ? prisma.project.findMany({
            where: { id: { in: requestedProjectIds }, userId: user.id },
            select: { id: true },
          })
        : Promise.resolve([]),
      requestedProjectIds !== undefined && requestedProjectIds.length === 0
        ? ensureMiscellaneousProject(prisma, user.id)
        : Promise.resolve(null),
    ]);

    if (!existing) {
      return { success: false, error: 'Task not found.' };
    }
    if (
      requestedLinkIds !== undefined &&
      requestedLinkIds.length > 0 &&
      foundLinks.length !== requestedLinkIds.length
    ) {
      return {
        success: false,
        error:
          requestedLinkIds.length === 1
            ? 'Selected source link was not found.'
            : 'One or more selected source links were not found.',
      };
    }
    if (
      requestedProjectIds !== undefined &&
      requestedProjectIds.length > 0 &&
      foundProjects.length !== requestedProjectIds.length
    ) {
      return {
        success: false,
        error:
          requestedProjectIds.length === 1
            ? 'Selected project was not found.'
            : 'One or more selected projects were not found.',
      };
    }
    if (requestedProjectIds !== undefined && requestedProjectIds.length === 0 && !fallbackProject) {
      return { success: false, error: 'Selected project was not found.' };
    }

    const resolvedProjectIds =
      requestedProjectIds !== undefined
        ? requestedProjectIds.length > 0
          ? requestedProjectIds
          : [fallbackProject!.id]
        : undefined;

    const nextStartDate =
      parsed.data.startDate !== undefined
        ? parsed.data.startDate && parsed.data.startDate.trim() !== ''
          ? new Date(parsed.data.startDate)
          : null
        : existing.startDate;
    const nextDueDate =
      parsed.data.dueDate !== undefined
        ? parsed.data.dueDate && parsed.data.dueDate.trim() !== ''
          ? new Date(parsed.data.dueDate)
          : null
        : existing.dueDate;

    if (nextStartDate && nextDueDate && nextDueDate.getTime() < nextStartDate.getTime()) {
      return { success: false, error: 'Due date cannot be before start date.' };
    }

    const shouldRecalcStatus =
      parsed.data.status !== undefined ||
      parsed.data.startDate !== undefined ||
      parsed.data.dueDate !== undefined;

    let effectiveStatusUpdate: { status: TaskStatus } | Record<string, never> = {};
    let completedAtUpdate: { completedAt: Date | null } | Record<string, never> = {};

    if (shouldRecalcStatus) {
      const statusCheck = validateTaskStatusChange({
        requestedStatus: parsed.data.status ?? (existing.status as TaskStatus),
        existingStatus: existing.status as TaskStatus,
        startDate: nextStartDate,
        dueDate: nextDueDate,
      });
      if (!statusCheck.ok) {
        return { success: false, error: statusCheck.error };
      }
      effectiveStatusUpdate = { status: statusCheck.status };
      completedAtUpdate =
        statusCheck.status === 'done'
          ? { completedAt: existing.completedAt ?? new Date() }
          : { completedAt: null };
    }

    const txOps: Prisma.PrismaPromise<unknown>[] = [
      prisma.task.update({
        where: { id: existing.id },
        data: {
          ...(parsed.data.title !== undefined ? { title: parsed.data.title } : {}),
          ...(parsed.data.description !== undefined
            ? { description: parsed.data.description || null }
            : {}),
          ...(resolvedProjectIds !== undefined ? { projectId: resolvedProjectIds[0] } : {}),
          ...(requestedLinkIds !== undefined ? { linkId: requestedLinkIds[0] ?? null } : {}),
          ...(parsed.data.priority !== undefined ? { priority: parsed.data.priority } : {}),
          ...(parsed.data.startDate !== undefined ? { startDate: nextStartDate } : {}),
          ...(parsed.data.dueDate !== undefined ? { dueDate: nextDueDate } : {}),
          ...effectiveStatusUpdate,
          ...completedAtUpdate,
        },
      }),
    ];

    if (resolvedProjectIds !== undefined) {
      txOps.push(
        prisma.taskProject.deleteMany({
          where: { taskId: existing.id, projectId: { notIn: resolvedProjectIds } },
        }),
        prisma.taskProject.createMany({
          data: resolvedProjectIds.map(projectId => ({ taskId: existing.id, projectId })),
          skipDuplicates: true,
        })
      );
    }

    if (requestedLinkIds !== undefined) {
      if (requestedLinkIds.length === 0) {
        txOps.push(
          prisma.taskLink.deleteMany({
            where: { taskId: existing.id },
          })
        );
      } else {
        txOps.push(
          prisma.taskLink.deleteMany({
            where: { taskId: existing.id, linkId: { notIn: requestedLinkIds } },
          }),
          prisma.taskLink.createMany({
            data: requestedLinkIds.map(linkId => ({ taskId: existing.id, linkId })),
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

    revalidateTaskViews([
      existing.linkId,
      ...existing.taskLinks.map(tl => tl.linkId),
      ...(requestedLinkIds ?? []),
    ]);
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

  if (isAutoTaskStatus(parsed.data)) {
    return {
      success: false,
      error: 'At Risk and Not Started are managed automatically based on start and due dates.',
    };
  }

  if (!isUuid(taskId)) {
    return { success: false, error: 'Task not found.' };
  }

  try {
    const user = await requireActionUser();
    const prisma = getPrisma();

    const existing = await prisma.task.findFirst({
      where: { id: taskId, userId: user.id },
      select: {
        id: true,
        status: true,
        startDate: true,
        dueDate: true,
        linkId: true,
        taskLinks: { select: { linkId: true } },
      },
    });
    if (!existing) {
      return { success: false, error: 'Task not found.' };
    }

    const statusCheck = validateTaskStatusChange({
      requestedStatus: parsed.data,
      existingStatus: existing.status as TaskStatus,
      startDate: existing.startDate,
      dueDate: existing.dueDate,
    });
    if (!statusCheck.ok) {
      return { success: false, error: statusCheck.error };
    }

    const rows = await prisma.$queryRaw<Array<{ linkId: string | null; linkIds: string[] }>>`
      UPDATE tasks
      SET
        status = ${statusCheck.status},
        completed_at = CASE
          WHEN ${statusCheck.status} = 'done' THEN COALESCE(completed_at, NOW())
          ELSE NULL
        END,
        updated_at = NOW()
      WHERE id = ${taskId}::uuid AND user_id = ${user.id}::uuid
      RETURNING
        link_id AS "linkId",
        ARRAY(SELECT tl.link_id::text FROM task_links tl WHERE tl.task_id = tasks.id) AS "linkIds"
    `;

    const updated = rows[0];
    if (!updated) {
      return { success: false, error: 'Task not found.' };
    }

    revalidateTaskViews([updated.linkId, ...(updated.linkIds ?? [])]);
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
  if (!isUuid(taskId)) {
    return { success: false, error: 'Task not found.' };
  }

  try {
    const user = await requireActionUser();
    const prisma = getPrisma();

    const rows = await prisma.$queryRaw<Array<{ linkId: string | null; linkIds: string[] }>>`
      DELETE FROM tasks
      WHERE id = ${taskId}::uuid AND user_id = ${user.id}::uuid
      RETURNING
        link_id AS "linkId",
        ARRAY(SELECT tl.link_id::text FROM task_links tl WHERE tl.task_id = tasks.id) AS "linkIds"
    `;

    const deleted = rows[0];
    if (!deleted) {
      return { success: false, error: 'Task not found.' };
    }

    revalidateTaskViews([deleted.linkId, ...(deleted.linkIds ?? [])]);
    return { success: true };
  } catch (error) {
    console.error('Delete task error:', error);
    return {
      success: false,
      error: 'Failed to delete task. Please try again.',
    };
  }
}
