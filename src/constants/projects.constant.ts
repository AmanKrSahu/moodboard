import type * as React from 'react';
import { CircleCheck, FolderBookmark, PauseCircle } from 'lucide-react';
import type { ProjectStatus } from '@/types';

export const DEFAULT_PROJECT_NAME = 'Miscellaneous';

export interface ProjectStatusConfig {
  id: ProjectStatus;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  accentClass: string;
}

export const PROJECT_STATUSES: ProjectStatusConfig[] = [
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
    id: 'completed',
    label: 'Completed',
    icon: CircleCheck,
    accentClass: 'text-emerald-600 dark:text-emerald-400',
  },
];
