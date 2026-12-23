import type * as React from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CircleCheck,
  FolderBookmark,
  PauseCircle,
} from 'lucide-react';
import type { ProjectStatus } from '@/types';

export const DEFAULT_PROJECT_NAME = 'Miscellaneous';

export const AUTO_MANAGED_PROJECT_STATUSES: ReadonlySet<ProjectStatus> = new Set([
  'not_started',
  'at_risk',
]);

export const MANUAL_PROJECT_STATUSES: readonly ProjectStatus[] = ['active', 'on_hold', 'completed'];

export interface ProjectStatusConfig {
  id: ProjectStatus;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  accentClass: string;
  autoManaged?: boolean;
}

export const PROJECT_STATUSES: ProjectStatusConfig[] = [
  {
    id: 'not_started',
    label: 'Not Started',
    icon: CalendarClock,
    accentClass: 'text-slate-500 dark:text-slate-400',
    autoManaged: true,
  },
  {
    id: 'active',
    label: 'Active',
    icon: FolderBookmark,
    accentClass: 'text-foreground',
  },
  {
    id: 'on_hold',
    label: 'On Hold',
    icon: PauseCircle,
    accentClass: 'text-amber-600 dark:text-amber-400',
  },
  {
    id: 'at_risk',
    label: 'At Risk',
    icon: AlertTriangle,
    accentClass: 'text-red-600 dark:text-red-400',
    autoManaged: true,
  },
  {
    id: 'completed',
    label: 'Completed',
    icon: CircleCheck,
    accentClass: 'text-emerald-600 dark:text-emerald-400',
  },
];
