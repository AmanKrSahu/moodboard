import type * as React from 'react';
import { CircleCheck, CircleDashed, Timer } from 'lucide-react';
import type { TaskStatus } from '@/types';

export interface TaskColumnConfig {
  id: TaskStatus;
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  accentClass: string;
}

export const TASK_COLUMNS: TaskColumnConfig[] = [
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
    id: 'done',
    title: 'Done',
    icon: CircleCheck,
    accentClass: 'text-emerald-600 dark:text-emerald-400',
  },
];
