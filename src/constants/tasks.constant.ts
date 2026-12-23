import type * as React from 'react';
import { AlertTriangle, CalendarClock, CircleCheck, CircleDashed, Timer } from 'lucide-react';
import type { TaskStatus } from '@/types';

export interface TaskColumnConfig {
  id: TaskStatus;
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  accentClass: string;
  autoManaged?: boolean;
}

export const AUTO_MANAGED_TASK_STATUSES: ReadonlySet<TaskStatus> = new Set([
  'not_started',
  'at_risk',
]);

export const MANUAL_TASK_STATUSES: readonly TaskStatus[] = ['todo', 'in_progress', 'done'];

export const OPEN_TASK_STATUSES: readonly TaskStatus[] = [
  'not_started',
  'todo',
  'in_progress',
  'at_risk',
];

export const TASK_COLUMNS: TaskColumnConfig[] = [
  {
    id: 'not_started',
    title: 'Not Started',
    icon: CalendarClock,
    accentClass: 'text-slate-500 dark:text-slate-400',
    autoManaged: true,
  },
  {
    id: 'todo',
    title: 'Todo',
    icon: CircleDashed,
    accentClass: 'text-muted-foreground',
  },
  {
    id: 'in_progress',
    title: 'In Progress',
    icon: Timer,
    accentClass: 'text-foreground',
  },
  {
    id: 'at_risk',
    title: 'At Risk',
    icon: AlertTriangle,
    accentClass: 'text-red-600 dark:text-red-400',
    autoManaged: true,
  },
  {
    id: 'done',
    title: 'Done',
    icon: CircleCheck,
    accentClass: 'text-emerald-600 dark:text-emerald-400',
  },
];
