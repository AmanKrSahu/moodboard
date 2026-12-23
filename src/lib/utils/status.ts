import type { ProjectStatus, TaskStatus } from '@/types';

const AUTO_TASK_STATUSES: ReadonlySet<TaskStatus> = new Set(['not_started', 'at_risk']);
const AUTO_PROJECT_STATUSES: ReadonlySet<ProjectStatus> = new Set(['not_started', 'at_risk']);

export function isAutoTaskStatus(status: TaskStatus): boolean {
  return AUTO_TASK_STATUSES.has(status);
}

export function isAutoProjectStatus(status: ProjectStatus): boolean {
  return AUTO_PROJECT_STATUSES.has(status);
}

function toStartOfDayTime(value: Date | string | null | undefined): number | null {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

export function isPastDueDate(
  dueDate: Date | string | null | undefined,
  now: Date = new Date()
): boolean {
  const dueDay = toStartOfDayTime(dueDate);
  if (dueDay === null) return false;
  const todayDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return dueDay < todayDay;
}

export function isFutureStartDate(
  startDate: Date | string | null | undefined,
  now: Date = new Date()
): boolean {
  const startDay = toStartOfDayTime(startDate);
  if (startDay === null) return false;
  const todayDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return startDay > todayDay;
}

/**
 * Computes the effective persisted status for a task based on its desired status and dates.
 * - `done` is terminal (never auto-transitions).
 * - Passed `dueDate` -> `at_risk`. (Tasks without a `dueDate` never become `at_risk`.)
 * - Future `startDate` -> `not_started`.
 * - Otherwise, auto-managed statuses recover to `todo`.
 */
export function resolveEffectiveTaskStatus(params: {
  status: TaskStatus;
  startDate?: Date | string | null;
  dueDate?: Date | string | null;
  now?: Date;
}): TaskStatus {
  const { status, startDate, dueDate, now = new Date() } = params;
  if (status === 'done') return 'done';

  if (isPastDueDate(dueDate, now)) {
    return 'at_risk';
  }
  if (isFutureStartDate(startDate, now)) {
    return 'not_started';
  }
  if (isAutoTaskStatus(status)) {
    return 'todo';
  }
  return status;
}

/**
 * Computes the effective persisted status for a project based on its desired status and dates.
 * - `completed` and built-in default (`Miscellaneous`) projects never auto-transition.
 * - Passed `dueDate` -> `at_risk`. (Projects without a `dueDate` never become `at_risk`.)
 * - Future `startDate` -> `not_started`.
 * - Otherwise, auto-managed statuses recover to `active`.
 */
export function resolveEffectiveProjectStatus(params: {
  status: ProjectStatus;
  startDate?: Date | string | null;
  dueDate?: Date | string | null;
  isDefault?: boolean;
  now?: Date;
}): ProjectStatus {
  const { status, startDate, dueDate, isDefault = false, now = new Date() } = params;
  if (isDefault || status === 'completed') return status;

  if (isPastDueDate(dueDate, now)) {
    return 'at_risk';
  }
  if (isFutureStartDate(startDate, now)) {
    return 'not_started';
  }
  if (isAutoProjectStatus(status)) {
    return 'active';
  }
  return status;
}

export function validateTaskStatusChange(params: {
  requestedStatus: TaskStatus;
  existingStatus?: TaskStatus | null;
  startDate?: Date | string | null;
  dueDate?: Date | string | null;
  now?: Date;
}): { ok: true; status: TaskStatus } | { ok: false; error: string } {
  const { requestedStatus, existingStatus = null, startDate, dueDate, now = new Date() } = params;

  if (isAutoTaskStatus(requestedStatus) && requestedStatus !== existingStatus) {
    return {
      ok: false,
      error: 'At Risk and Not Started are managed automatically based on start and due dates.',
    };
  }

  if (requestedStatus === 'done') {
    return { ok: true, status: 'done' };
  }

  if (
    existingStatus === 'at_risk' &&
    requestedStatus !== 'at_risk' &&
    isPastDueDate(dueDate, now)
  ) {
    return {
      ok: false,
      error: 'Extend or clear the due date before changing status from At Risk.',
    };
  }

  if (
    existingStatus === 'not_started' &&
    requestedStatus !== 'not_started' &&
    isFutureStartDate(startDate, now)
  ) {
    return {
      ok: false,
      error: 'Move the start date to today or earlier before changing status from Not Started.',
    };
  }

  return {
    ok: true,
    status: resolveEffectiveTaskStatus({
      status: requestedStatus,
      startDate,
      dueDate,
      now,
    }),
  };
}

export function validateProjectStatusChange(params: {
  requestedStatus: ProjectStatus;
  existingStatus?: ProjectStatus | null;
  startDate?: Date | string | null;
  dueDate?: Date | string | null;
  isDefault?: boolean;
  now?: Date;
}): { ok: true; status: ProjectStatus } | { ok: false; error: string } {
  const {
    requestedStatus,
    existingStatus = null,
    startDate,
    dueDate,
    isDefault = false,
    now = new Date(),
  } = params;

  if (isAutoProjectStatus(requestedStatus) && requestedStatus !== existingStatus) {
    return {
      ok: false,
      error: 'At Risk and Not Started are managed automatically based on start and target dates.',
    };
  }

  if (isDefault || requestedStatus === 'completed') {
    return { ok: true, status: requestedStatus };
  }

  if (
    existingStatus === 'at_risk' &&
    requestedStatus !== 'at_risk' &&
    isPastDueDate(dueDate, now)
  ) {
    return {
      ok: false,
      error: 'Extend or clear the target date before changing status from At Risk.',
    };
  }

  if (
    existingStatus === 'not_started' &&
    requestedStatus !== 'not_started' &&
    isFutureStartDate(startDate, now)
  ) {
    return {
      ok: false,
      error: 'Move the start date to today or earlier before changing status from Not Started.',
    };
  }

  return {
    ok: true,
    status: resolveEffectiveProjectStatus({
      status: requestedStatus,
      startDate,
      dueDate,
      isDefault,
      now,
    }),
  };
}
