import { format, isSameDay, isSameYear } from 'date-fns';
import type { Project, Task, TaskLinkSummary, TaskProjectSummary } from '@/types';

/**
 * Returns whether a task belongs to a project (including unassigned legacy tasks
 * mapped to the built-in default Miscellaneous project).
 */
export function taskBelongsToProject(
  task: Task,
  project: Pick<Project, 'id' | 'isDefault'>
): boolean {
  const projects = getTaskProjects(task);
  if (projects.some(p => p.id === project.id)) return true;
  if (project.isDefault && projects.length === 0 && !task.projectId) return true;
  return false;
}

/**
 * Returns all projects associated with a task, falling back to the legacy single-project
 * columns when `task.projects` is not populated (for example in older test fixtures).
 */
export function getTaskProjects(task: Task): TaskProjectSummary[] {
  if (task.projects && task.projects.length > 0) {
    return task.projects;
  }

  if (task.projectId && task.projectName) {
    return [
      {
        id: task.projectId,
        name: task.projectName,
        color: task.projectColor ?? '#64748B',
        icon: task.projectIcon ?? null,
        isDefault: Boolean(task.projectIsDefault),
      },
    ];
  }

  return [];
}

/**
 * Returns all links associated with a task, falling back to the legacy single-link
 * columns when `task.links` is not populated (for example in older test fixtures).
 */
export function getTaskLinks(task: Task): TaskLinkSummary[] {
  if (task.links && task.links.length > 0) {
    return task.links;
  }

  if (task.linkId && task.linkUrl) {
    return [
      {
        id: task.linkId,
        title: task.linkTitle,
        url: task.linkUrl,
        platform: task.linkPlatform ?? 'web',
        sourceType: task.linkSourceType ?? 'reading',
        sourceId: task.linkSourceId,
        sourceName: task.linkSourceName,
        collectionId: task.collectionId ?? '',
        collectionName: task.collectionName ?? '',
        collectionColor: task.collectionColor ?? '#64748B',
        collections: task.collections,
      },
    ];
  }

  return [];
}

const TASK_PRIORITY_RANK: Record<string, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

function getStartOfDayTime(value: Date | string | null | undefined): number | null {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

/**
 * Default comparator for tasks:
 * 1. Open tasks with no due/end date whose start date has been reached/passed come first,
 *    sorted by priority (`high` -> `medium` -> `low`), then earliest start date.
 * 2. Remaining tasks sorted by priority (`high` -> `medium` -> `low`),
 *    then earliest end / due date (undated tasks last).
 * 3. Tie-breaker: newest `createdAt` first.
 */
export function compareTasksByPriorityAndDueDate(
  a: {
    priority: string;
    status?: string;
    startDate?: Date | string | null | undefined;
    dueDate: Date | string | null | undefined;
    createdAt: Date | string;
  },
  b: {
    priority: string;
    status?: string;
    startDate?: Date | string | null | undefined;
    dueDate: Date | string | null | undefined;
    createdAt: Date | string;
  },
  now: Date = new Date()
): number {
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

  const aDue = a.dueDate ? new Date(a.dueDate).getTime() : null;
  const bDue = b.dueDate ? new Date(b.dueDate).getTime() : null;
  const aHasDue = aDue !== null && !Number.isNaN(aDue);
  const bHasDue = bDue !== null && !Number.isNaN(bDue);

  const aStartDay = getStartOfDayTime(a.startDate);
  const bStartDay = getStartOfDayTime(b.startDate);

  const aStartedNoDue =
    a.status !== 'done' && !aHasDue && aStartDay !== null && aStartDay <= todayStart;
  const bStartedNoDue =
    b.status !== 'done' && !bHasDue && bStartDay !== null && bStartDay <= todayStart;

  if (aStartedNoDue !== bStartedNoDue) {
    return aStartedNoDue ? -1 : 1;
  }

  const pDiff = (TASK_PRIORITY_RANK[a.priority] ?? 9) - (TASK_PRIORITY_RANK[b.priority] ?? 9);
  if (pDiff !== 0) return pDiff;

  if (aStartedNoDue && bStartedNoDue) {
    if (aStartDay !== bStartDay) return (aStartDay ?? 0) - (bStartDay ?? 0);
  } else {
    if (aHasDue && bHasDue && aDue !== bDue) return aDue - bDue;
    if (aHasDue && !bHasDue) return -1;
    if (!aHasDue && bHasDue) return 1;
  }

  const aCreated = new Date(a.createdAt).getTime();
  const bCreated = new Date(b.createdAt).getTime();
  if (!Number.isNaN(aCreated) && !Number.isNaN(bCreated) && aCreated !== bCreated) {
    return bCreated - aCreated;
  }
  return 0;
}

/**
 * Default comparator for projects (projects have no priority field):
 * keeps the default Miscellaneous project last, then sorts by earliest target/end date
 * (undated projects last), then alphabetically by name.
 */
export function compareProjectsByEndDate(
  a: { isDefault: boolean; dueDate: Date | string | null | undefined; name: string },
  b: { isDefault: boolean; dueDate: Date | string | null | undefined; name: string }
): number {
  const aDef = a.isDefault ? 1 : 0;
  const bDef = b.isDefault ? 1 : 0;
  if (aDef !== bDef) return aDef - bDef;

  const aDue = a.dueDate ? new Date(a.dueDate).getTime() : null;
  const bDue = b.dueDate ? new Date(b.dueDate).getTime() : null;
  const aValid = aDue !== null && !Number.isNaN(aDue);
  const bValid = bDue !== null && !Number.isNaN(bDue);

  if (aValid && bValid && aDue !== bDue) return aDue - bDue;
  if (aValid && !bValid) return -1;
  if (!aValid && bValid) return 1;

  return a.name.localeCompare(b.name);
}

/**
 * Formats an optional start date and due/target date pair into a concise label.
 */
export function formatDateRange(
  startDate: string | null | undefined,
  dueDate: string | null | undefined,
  options?: { includeYear?: boolean; targetPrefix?: boolean }
): string | null {
  const start = startDate ? new Date(startDate) : null;
  const due = dueDate ? new Date(dueDate) : null;
  const validStart = start && !Number.isNaN(start.getTime()) ? start : null;
  const validDue = due && !Number.isNaN(due.getTime()) ? due : null;

  if (!validStart && !validDue) return null;

  const fullFmt = options?.includeYear ? 'MMM d, yyyy' : 'MMM d';

  if (validStart && validDue) {
    if (isSameDay(validStart, validDue)) {
      return format(validDue, fullFmt);
    }
    if (isSameYear(validStart, validDue)) {
      return `${format(validStart, 'MMM d')} – ${format(validDue, fullFmt)}`;
    }
    return `${format(validStart, 'MMM d, yyyy')} – ${format(validDue, 'MMM d, yyyy')}`;
  }

  if (validStart) {
    return `Starts ${format(validStart, fullFmt)}`;
  }

  if (options?.targetPrefix) {
    return `Target ${format(validDue!, fullFmt)}`;
  }

  return format(validDue!, fullFmt);
}
