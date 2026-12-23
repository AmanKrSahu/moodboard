'use client';

import * as React from 'react';
import Link from 'next/link';
import { formatDistanceToNow, isBefore, startOfDay } from 'date-fns';
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Bookmark,
  CalendarDays,
  ChevronDown,
  CircleCheck,
  CircleFadingPlus,
  FolderBookmark,
  LibraryBig,
  ListChecks,
  ListTodo,
  Search,
  Timer,
  X,
} from 'lucide-react';
import { toast } from '@/components/ui/toast';
import {
  useDashboardQuery,
  useLinksQuery,
  useTaskMutations,
  useTasksQuery,
} from '@/hooks/api/use-vault';
import { getLinkDisplayTitle, getPlatformLabel } from '@/lib/utils/source';
import { formatDateRange, getTaskLinks, getTaskProjects } from '@/lib/utils/task';
import { useVaultActions } from '@/components/vault/vault-action-context';
import { useUIStore } from '@/stores/ui-store';
import type { DashboardData, Project, SavedLink, Task } from '@/types';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { PageHeader } from '@/components/page-header';
import { SOURCE_TYPE_OPTIONS } from '@/constants/sources.constant';
import { CollectionIcon } from '@/components/collections/collection-icon';
import { LinkThumbnail } from '@/components/links/link-thumbnail';

const MAX_DASHBOARD_ITEMS = 4;
const MAX_PROJECT_CHART_BARS = 6;

const TASK_STATUS_CHART_META = [
  {
    key: 'not_started' as const,
    label: 'Not Started',
    shortLabel: 'NS',
    barClass: 'bg-slate-400 dark:bg-slate-500',
    dotClass: 'bg-slate-400 dark:bg-slate-500',
  },
  {
    key: 'todo' as const,
    label: 'Todo',
    shortLabel: 'Todo',
    barClass: 'bg-foreground/35',
    dotClass: 'bg-foreground/35',
  },
  {
    key: 'in_progress' as const,
    label: 'In Progress',
    shortLabel: 'Prog',
    barClass: 'bg-sky-500 dark:bg-sky-400',
    dotClass: 'bg-sky-500 dark:bg-sky-400',
  },
  {
    key: 'at_risk' as const,
    label: 'At Risk',
    shortLabel: 'Risk',
    barClass: 'bg-rose-500 dark:bg-rose-400',
    dotClass: 'bg-rose-500 dark:bg-rose-400',
  },
  {
    key: 'done' as const,
    label: 'Done',
    shortLabel: 'Done',
    barClass: 'bg-emerald-500 dark:bg-emerald-400',
    dotClass: 'bg-emerald-500 dark:bg-emerald-400',
  },
] as const;

const PROJECT_STATUS_CHART_META = [
  {
    key: 'not_started' as const,
    label: 'Not Started',
    barClass: 'bg-slate-400 dark:bg-slate-500',
    dotClass: 'bg-slate-400 dark:bg-slate-500',
  },
  {
    key: 'active' as const,
    label: 'Active',
    barClass: 'bg-sky-500 dark:bg-sky-400',
    dotClass: 'bg-sky-500 dark:bg-sky-400',
  },
  {
    key: 'on_hold' as const,
    label: 'On Hold',
    barClass: 'bg-amber-500 dark:bg-amber-400',
    dotClass: 'bg-amber-500 dark:bg-amber-400',
  },
  {
    key: 'at_risk' as const,
    label: 'At Risk',
    barClass: 'bg-rose-500 dark:bg-rose-400',
    dotClass: 'bg-rose-500 dark:bg-rose-400',
  },
  {
    key: 'completed' as const,
    label: 'Done',
    barClass: 'bg-emerald-500 dark:bg-emerald-400',
    dotClass: 'bg-emerald-500 dark:bg-emerald-400',
  },
] as const;

function ActionQueueChart({ tasks, stats }: { tasks: Task[]; stats: DashboardData['stats'] }) {
  const statusCounts = React.useMemo(() => {
    const counts: Record<Task['status'], number> = {
      not_started: 0,
      todo: 0,
      in_progress: 0,
      at_risk: 0,
      done: 0,
    };

    if (tasks.length > 0) {
      for (const task of tasks) {
        counts[task.status] = (counts[task.status] ?? 0) + 1;
      }
      return counts;
    }

    const totalFromStats = stats.pendingTasks + stats.completedTasks;
    if (totalFromStats > 0) {
      const clampedAtRisk = Math.min(stats.overdueTasks, stats.pendingTasks);
      counts.at_risk = clampedAtRisk;
      counts.todo = Math.max(0, stats.pendingTasks - clampedAtRisk);
      counts.done = stats.completedTasks;
    }
    return counts;
  }, [tasks, stats.pendingTasks, stats.completedTasks, stats.overdueTasks]);

  const priorityCounts = React.useMemo(() => {
    const counts = { high: 0, medium: 0, low: 0 };
    for (const task of tasks) {
      if (task.status === 'done') continue;
      counts[task.priority] = (counts[task.priority] ?? 0) + 1;
    }
    return counts;
  }, [tasks]);

  const total =
    statusCounts.not_started +
    statusCounts.todo +
    statusCounts.in_progress +
    statusCounts.at_risk +
    statusCounts.done;

  if (total === 0) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <SectionEmptyPlaceholder
          icon={ListChecks}
          title="All caught up"
          description="Create tasks to see status distribution and completion insights here."
        />
      </div>
    );
  }

  const openCount = total - statusCounts.done;
  const completionPct = Math.round((statusCounts.done / total) * 100);
  const atRiskCount = statusCounts.at_risk;
  const maxBarCount = Math.max(1, ...TASK_STATUS_CHART_META.map(m => statusCounts[m.key]));
  const midLabel = maxBarCount > 1 ? Math.ceil(maxBarCount / 2) : null;
  const hasOpenPriority =
    priorityCounts.high > 0 || priorityCounts.medium > 0 || priorityCounts.low > 0;

  return (
    <div className="flex min-h-0 flex-1 flex-col justify-between gap-4">
      <div className="flex items-start justify-between gap-3">
        <div className="grid min-w-0 flex-1 grid-cols-3 gap-3">
          <div className="min-w-0">
            <p className="text-2xl font-semibold leading-none tracking-tight text-foreground tabular-nums">
              {openCount}
            </p>
            <p className="mt-1 truncate text-[11px] text-muted-foreground">Open tasks</p>
          </div>
          <div className="min-w-0">
            <p className="text-2xl font-semibold leading-none tracking-tight text-foreground tabular-nums">
              {completionPct}%
            </p>
            <p className="mt-1 truncate text-[11px] text-muted-foreground">Completed</p>
          </div>
          <div className="min-w-0">
            <p
              className={cn(
                'text-2xl font-semibold leading-none tracking-tight tabular-nums',
                atRiskCount > 0 ? 'text-destructive' : 'text-foreground'
              )}
            >
              {atRiskCount}
            </p>
            <p className="mt-1 truncate text-[11px] text-muted-foreground">At risk</p>
          </div>
        </div>
        {hasOpenPriority && (
          <div className="hidden shrink-0 items-center gap-2 rounded-lg bg-muted/55 px-2.5 py-1.5 text-[10px] font-medium text-muted-foreground tabular-nums sm:flex">
            <span className="inline-flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-rose-500 dark:bg-rose-400" />
              {priorityCounts.high}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-500 dark:bg-amber-400" />
              {priorityCounts.medium}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-slate-400 dark:bg-slate-500" />
              {priorityCounts.low}
            </span>
          </div>
        )}
      </div>

      <div className="relative flex min-h-34 flex-1 items-end gap-2 pt-4">
        <div
          aria-hidden="true"
          className="pointer-events-none flex h-full shrink-0 flex-col justify-between pb-6 pr-1 text-right text-[10px] leading-none text-muted-foreground/70 tabular-nums"
        >
          <span>{maxBarCount}</span>
          <span>{midLabel ?? ''}</span>
          <span>0</span>
        </div>

        <div className="relative flex h-full min-w-0 flex-1 flex-col">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 bottom-6 flex flex-col justify-between"
          >
            <div className="border-t border-dashed border-border/65" />
            <div className="border-t border-dashed border-border/50" />
            <div className="border-t border-border/80" />
          </div>

          <div className="relative z-10 grid h-full min-w-0 flex-1 grid-cols-5 gap-2 sm:gap-3">
            {TASK_STATUS_CHART_META.map(meta => {
              const count = statusCounts[meta.key];
              const pct = Math.round((count / total) * 100);
              const heightPct =
                count > 0 ? Math.max(8, Math.round((count / maxBarCount) * 100)) : 0;

              return (
                <Link
                  key={meta.key}
                  href={`/tasks/status/${meta.key}`}
                  title={`${meta.label}: ${count} ${count === 1 ? 'task' : 'tasks'} (${pct}%)`}
                  aria-label={`${meta.label}: ${count} ${count === 1 ? 'task' : 'tasks'} (${pct}%)`}
                  className="group flex h-full min-w-0 flex-col items-center focus-visible:outline-none"
                >
                  <div className="flex min-h-0 w-full flex-1 flex-col items-center justify-end gap-1 pb-0.5">
                    <span
                      className={cn(
                        'text-[10px] font-medium leading-none tabular-nums transition-colors',
                        count > 0
                          ? 'text-foreground group-hover:text-foreground'
                          : 'text-muted-foreground/50'
                      )}
                    >
                      {count}
                    </span>
                    <div className="flex h-full max-h-24 w-full max-w-9 items-end justify-center">
                      {count > 0 ? (
                        <div
                          className={cn(
                            'w-full rounded-t-md transition-all duration-300 group-hover:opacity-80',
                            meta.barClass
                          )}
                          style={{ height: `${heightPct}%` }}
                        />
                      ) : (
                        <div className="h-0.5 w-full rounded-full bg-muted" />
                      )}
                    </div>
                  </div>
                  <span className="flex h-6 w-full items-center justify-center truncate text-[11px] font-medium text-muted-foreground transition-colors group-hover:text-foreground">
                    {meta.shortLabel}
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </div>

      <div className="shrink-0 space-y-2.5">
        <div className="flex h-2.5 w-full gap-0.5 overflow-hidden rounded-full bg-muted">
          {TASK_STATUS_CHART_META.map(meta => {
            const count = statusCounts[meta.key];
            if (count === 0) return null;
            const pct = Math.round((count / total) * 100);
            return (
              <Link
                key={meta.key}
                href={`/tasks/status/${meta.key}`}
                title={`${meta.label}: ${count} (${pct}%)`}
                aria-label={`${meta.label} segment ${pct}%`}
                className={cn(
                  'h-full rounded-full transition-opacity hover:opacity-80',
                  meta.barClass
                )}
                style={{ width: `${(count / total) * 100}%` }}
              />
            );
          })}
        </div>

        <div className="grid grid-cols-3 gap-x-2 gap-y-1.5 sm:grid-cols-5">
          {TASK_STATUS_CHART_META.map(meta => {
            const count = statusCounts[meta.key];
            const pct = Math.round((count / total) * 100);
            return (
              <Link
                key={meta.key}
                href={`/tasks/status/${meta.key}`}
                className="group min-w-0 rounded-md px-1 py-0.5 transition-colors hover:bg-muted/60"
              >
                <div className="flex min-w-0 items-center gap-1.5">
                  <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', meta.dotClass)} />
                  <span className="truncate text-[10px] text-muted-foreground group-hover:text-foreground">
                    {meta.shortLabel}
                  </span>
                </div>
                <p className="mt-0.5 flex items-baseline gap-1 pl-3 tabular-nums">
                  <span className="text-xs font-semibold leading-none text-foreground">
                    {count}
                  </span>
                  <span className="text-[10px] leading-none text-muted-foreground">{pct}%</span>
                </p>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function ProjectsChart({
  projects,
  totalProjects,
  activeProjects,
  overdueTasks,
}: {
  projects: Project[];
  totalProjects: number;
  activeProjects: number;
  overdueTasks: number;
}) {
  const rankedProjects = React.useMemo(() => {
    const statusRank: Record<Project['status'], number> = {
      at_risk: 0,
      active: 1,
      not_started: 2,
      on_hold: 3,
      completed: 4,
    };

    const customOrPopulated = projects.filter(
      p => !p.isDefault || p.taskCounts.total > 0 || projects.length === 1
    );

    return [...customOrPopulated].sort((a, b) => {
      const sDiff = statusRank[a.status] - statusRank[b.status];
      if (sDiff !== 0) return sDiff;
      if (a.isDefault !== b.isDefault) return a.isDefault ? 1 : -1;
      if (a.taskCounts.overdue !== b.taskCounts.overdue) {
        return b.taskCounts.overdue - a.taskCounts.overdue;
      }
      if (a.taskCounts.total !== b.taskCounts.total) {
        return b.taskCounts.total - a.taskCounts.total;
      }
      if (a.dueDate && b.dueDate) {
        return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
      }
      if (a.dueDate) return -1;
      if (b.dueDate) return 1;
      return a.name.localeCompare(b.name);
    });
  }, [projects]);

  const statusCounts = React.useMemo(() => {
    const counts: Record<Project['status'], number> = {
      not_started: 0,
      active: 0,
      on_hold: 0,
      at_risk: 0,
      completed: 0,
    };
    for (const p of projects) {
      counts[p.status] = (counts[p.status] ?? 0) + 1;
    }
    return counts;
  }, [projects]);

  if (projects.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <SectionEmptyPlaceholder
          icon={FolderBookmark}
          title="No projects yet"
          description="Create a project to group tasks and monitor progress."
        />
      </div>
    );
  }

  const visibleBars = rankedProjects.slice(0, MAX_PROJECT_CHART_BARS);
  const remainingCount = Math.max(0, rankedProjects.length - visibleBars.length);
  const totalTaskUnits = projects.reduce((sum, p) => sum + p.taskCounts.total, 0);
  const totalDoneUnits = projects.reduce((sum, p) => sum + p.taskCounts.done, 0);
  const overallProgressPct =
    totalTaskUnits > 0
      ? Math.round((totalDoneUnits / totalTaskUnits) * 100)
      : Math.round((statusCounts.completed / projects.length) * 100);

  return (
    <div className="flex min-h-0 flex-1 flex-col justify-between gap-3.5">
      <div className="grid grid-cols-3 gap-3">
        <div className="min-w-0">
          <p className="text-2xl font-semibold leading-none tracking-tight text-foreground tabular-nums">
            {activeProjects}
          </p>
          <p className="mt-1 truncate text-[11px] text-muted-foreground">
            of {totalProjects} {totalProjects === 1 ? 'project' : 'projects'}
          </p>
        </div>
        <div className="min-w-0">
          <p className="text-2xl font-semibold leading-none tracking-tight text-foreground tabular-nums">
            {overallProgressPct}%
          </p>
          <p className="mt-1 truncate text-[11px] text-muted-foreground">
            {totalTaskUnits > 0 ? `${totalDoneUnits}/${totalTaskUnits} tasks` : 'Progress'}
          </p>
        </div>
        <div className="min-w-0">
          <p
            className={cn(
              'text-2xl font-semibold leading-none tracking-tight tabular-nums',
              overdueTasks > 0 ? 'text-destructive' : 'text-foreground'
            )}
          >
            {overdueTasks}
          </p>
          <p className="mt-1 truncate text-[11px] text-muted-foreground">Overdue tasks</p>
        </div>
      </div>

      <div className="relative flex min-h-30 flex-1 items-end gap-2 pt-2">
        <div
          aria-hidden="true"
          className="pointer-events-none flex h-full shrink-0 flex-col justify-between pb-6 pr-1 text-right text-[10px] leading-none text-muted-foreground/70 tabular-nums"
        >
          <span>100%</span>
          <span>50%</span>
          <span>0%</span>
        </div>

        <div className="relative flex h-full min-w-0 flex-1 flex-col">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 bottom-6 flex flex-col justify-between"
          >
            <div className="border-t border-dashed border-border/65" />
            <div className="border-t border-dashed border-border/50" />
            <div className="border-t border-border/80" />
          </div>

          <div
            className="relative z-10 grid h-full min-w-0 flex-1 gap-2 sm:gap-2.5"
            style={{
              gridTemplateColumns: `repeat(${Math.max(visibleBars.length, 1)}, minmax(0, 1fr))`,
            }}
          >
            {visibleBars.map(project => {
              const { total, done, overdue } = project.taskCounts;
              const pct = total > 0 ? Math.round((done / total) * 100) : 0;
              const fillPct = pct > 0 ? Math.max(8, pct) : 0;
              const tooltip = `${project.name}: ${
                total === 0 ? 'No tasks' : `${done}/${total} tasks (${pct}%)`
              }${overdue > 0 ? ` · ${overdue} overdue` : ''}`;

              return (
                <Link
                  key={project.id}
                  href={`/projects/${project.id}`}
                  title={tooltip}
                  aria-label={tooltip}
                  className="group flex h-full min-w-0 flex-col items-center focus-visible:outline-none"
                >
                  <div className="flex min-h-0 w-full flex-1 flex-col items-center justify-end gap-1 pb-0.5">
                    <span className="text-[10px] font-medium leading-none text-muted-foreground tabular-nums transition-colors group-hover:text-foreground">
                      {pct}%
                    </span>
                    <div className="flex h-full max-h-22 w-full max-w-8 items-end overflow-hidden rounded-t-md bg-muted/65">
                      {fillPct > 0 && (
                        <div
                          className="w-full rounded-t-md transition-all duration-300 group-hover:opacity-80"
                          style={{ height: `${fillPct}%`, backgroundColor: project.color }}
                        />
                      )}
                    </div>
                  </div>
                  <span className="flex h-6 w-full items-center justify-center gap-1 px-0.5 text-[11px] font-medium text-muted-foreground transition-colors group-hover:text-foreground">
                    <span
                      className="h-1.5 w-1.5 shrink-0 rounded-full"
                      style={{ backgroundColor: project.color }}
                    />
                    <span className="truncate">{project.name}</span>
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </div>

      <div className="shrink-0 space-y-2">
        <div className="flex h-2 w-full gap-0.5 overflow-hidden rounded-full bg-muted">
          {PROJECT_STATUS_CHART_META.map(meta => {
            const count = statusCounts[meta.key];
            if (count === 0) return null;
            return (
              <div
                key={meta.key}
                title={`${meta.label}: ${count}`}
                className={cn('h-full rounded-full transition-all', meta.barClass)}
                style={{ width: `${(count / projects.length) * 100}%` }}
              />
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-2 overflow-hidden whitespace-nowrap text-[11px]">
          <div className="flex min-w-0 items-center gap-x-2.5 overflow-hidden">
            {PROJECT_STATUS_CHART_META.filter(meta => statusCounts[meta.key] > 0).map(meta => (
              <span key={meta.key} className="inline-flex shrink-0 items-center gap-1 tabular-nums">
                <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', meta.dotClass)} />
                <span className="text-muted-foreground">{meta.label}</span>
                <span className="font-semibold text-foreground">{statusCounts[meta.key]}</span>
              </span>
            ))}
          </div>
          {remainingCount > 0 && (
            <Link
              href="/projects"
              className="shrink-0 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground tabular-nums"
            >
              +{remainingCount} more
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}

function OverflowFooterLink({
  remaining,
  label,
  href,
}: {
  remaining: number;
  label: string;
  href: string;
}) {
  if (remaining <= 0) return null;
  return (
    <div className="mt-auto pt-2">
      <Link
        href={href}
        className="inline-flex h-5 items-center gap-1 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground tabular-nums"
      >
        <span>
          +{remaining} more {label}
        </span>
        <ArrowRight className="h-3 w-3" />
      </Link>
    </div>
  );
}

function SectionEmptyPlaceholder({
  icon: Icon,
  title,
  description,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-6 text-center">
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-secondary text-foreground">
        <Icon className="h-4 w-4" />
      </div>
      <p className="mt-3 text-sm font-semibold text-foreground">{title}</p>
      <p className="mx-auto mt-1 max-w-xs text-xs leading-relaxed text-muted-foreground">
        {description}
      </p>
    </div>
  );
}

function CompactLinkRow({ link }: { link: SavedLink }) {
  const title = getLinkDisplayTitle(link.title, link.url);
  const platformName = link.sourceName?.trim() || getPlatformLabel(link.platform, link.url);
  const linkCollections =
    link.collections && link.collections.length > 0
      ? link.collections
      : [
          {
            id: link.collectionId,
            name: link.collectionName,
            color: link.collectionColor,
            icon: link.collectionIcon,
          },
        ];
  const extraCollections = Math.max(0, linkCollections.length - 1);
  return (
    <div className="flex h-17.5 items-center justify-between gap-3 rounded-lg border border-border bg-background px-2.5 transition-colors hover:border-foreground/25">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <Link href={`/library/${link.id}`} className="shrink-0">
          <LinkThumbnail
            linkId={link.id}
            thumbnailUrl={link.thumbnailUrl}
            title={title}
            sourceType={link.sourceType}
            platform={link.platform}
            sourceName={link.sourceName}
            sourceIcon={link.sourceIcon}
            sourceColor={link.sourceColor}
            url={link.url}
            compact
            className="h-12 w-12 rounded-lg border border-border"
          />
        </Link>
        <div className="min-w-0 flex-1">
          <Link
            href={`/library/${link.id}`}
            className="block truncate text-sm font-medium text-foreground hover:opacity-75"
          >
            {title}
          </Link>
          <div className="mt-0.5 flex items-center gap-1.5 overflow-hidden whitespace-nowrap text-[11px] text-muted-foreground">
            <span
              title={linkCollections.map(c => c.name).join(', ')}
              className="inline-flex min-w-0 items-center gap-1"
            >
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: linkCollections[0].color }}
              />
              <span className="truncate">{linkCollections[0].name}</span>
              {extraCollections > 0 && (
                <span className="shrink-0 text-[10px] font-medium text-foreground/75 tabular-nums">
                  +{extraCollections}
                </span>
              )}
            </span>
            <span className="shrink-0">· {platformName}</span>
            {!link.notes?.trim() && (
              <span className="shrink-0 text-amber-600 dark:text-amber-400">· Needs notes</span>
            )}
            {link.tasks.length > 0 && (
              <span className="shrink-0 tabular-nums">
                · {link.tasks.length} {link.tasks.length === 1 ? 'task' : 'tasks'}
              </span>
            )}
            <span className="shrink-0 tabular-nums">
              · {formatDistanceToNow(new Date(link.createdAt), { addSuffix: true })}
            </span>
          </div>
        </div>
      </div>

      <Button
        variant="ghost"
        size="icon-sm"
        asChild
        className="shrink-0"
        title={`Open on ${platformName}`}
      >
        <a
          href={link.url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Open ${title} on ${platformName}`}
        >
          <ArrowUpRight className="h-4 w-4 text-muted-foreground" />
        </a>
      </Button>
    </div>
  );
}

function CompactTaskRow({
  task,
  onComplete,
}: {
  task: Task;
  onComplete?: (taskId: string) => void;
}) {
  const { openEditTask } = useVaultActions();

  return (
    <div className="flex h-17.5 items-center justify-between gap-3 rounded-lg border border-border bg-background px-2.5">
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        {task.status !== 'done' && onComplete ? (
          <button
            type="button"
            onClick={() => onComplete(task.id)}
            aria-label={`Mark "${task.title}" done`}
            className="shrink-0 cursor-pointer text-muted-foreground hover:text-emerald-600"
          >
            <Timer className="h-4 w-4" />
          </button>
        ) : (
          <CircleCheck className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
        )}
        <div className="min-w-0 flex-1">
          <button
            type="button"
            onClick={() => openEditTask(task)}
            className={cn(
              'block w-full cursor-pointer truncate text-left text-sm font-medium hover:opacity-75',
              task.status === 'done' && 'line-through text-muted-foreground'
            )}
          >
            {task.title}
          </button>
          <div className="mt-1 flex items-center gap-2 overflow-hidden whitespace-nowrap text-[11px] text-muted-foreground">
            <Badge
              variant={
                task.priority === 'high'
                  ? 'destructive'
                  : task.priority === 'medium'
                    ? 'warning'
                    : 'secondary'
              }
              className="shrink-0 px-1.5 py-0 text-[10px] capitalize"
            >
              {task.priority}
            </Badge>
            {(() => {
              const nonDefaultProjects = getTaskProjects(task).filter(p => !p.isDefault);
              const primaryProject = nonDefaultProjects[0];
              if (!primaryProject) return null;
              const extraCount = nonDefaultProjects.length - 1;
              return (
                <Link
                  href={`/projects/${primaryProject.id}`}
                  title={nonDefaultProjects.map(p => p.name).join(', ')}
                  className="inline-flex max-w-35 min-w-0 items-center gap-1 text-muted-foreground hover:text-foreground"
                >
                  <span
                    className="h-1.5 w-1.5 shrink-0 rounded-full"
                    style={{ backgroundColor: primaryProject.color ?? '#64748B' }}
                  />
                  <span className="truncate">{primaryProject.name}</span>
                  {extraCount > 0 && (
                    <span className="shrink-0 text-[10px] font-medium text-muted-foreground tabular-nums">
                      +{extraCount}
                    </span>
                  )}
                </Link>
              );
            })()}
            {(() => {
              const label = formatDateRange(task.startDate, task.dueDate);
              if (!label) return null;
              return (
                <span
                  className={cn(
                    'inline-flex shrink-0 items-center gap-1 tabular-nums',
                    task.status !== 'done' &&
                      task.dueDate &&
                      isBefore(new Date(task.dueDate), startOfDay(new Date())) &&
                      'font-medium text-destructive'
                  )}
                >
                  <CalendarDays className="h-3 w-3" />
                  {label}
                </span>
              );
            })()}
            {(() => {
              const taskLinks = getTaskLinks(task);
              const primaryLink = taskLinks[0];
              if (!primaryLink) return null;
              const extraCount = taskLinks.length - 1;
              return (
                <Link
                  href={`/library/${primaryLink.id}`}
                  title={taskLinks.map(l => getLinkDisplayTitle(l.title, l.url)).join(', ')}
                  className="inline-flex min-w-0 max-w-full items-center gap-1 text-foreground underline-offset-4 hover:underline"
                >
                  <span className="truncate">
                    {getLinkDisplayTitle(primaryLink.title, primaryLink.url)}
                  </span>
                  {extraCount > 0 && (
                    <span className="shrink-0 text-[10px] font-medium text-muted-foreground tabular-nums">
                      +{extraCount}
                    </span>
                  )}
                </Link>
              );
            })()}
          </div>
        </div>
      </div>
    </div>
  );
}

function CompactProjectRow({
  project,
  variant = 'list',
}: {
  project: Project;
  variant?: 'list' | 'card';
}) {
  const { total, done, in_progress: inProgress, overdue } = project.taskCounts;
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;

  return (
    <Link
      href={`/projects/${project.id}`}
      className={cn(
        'flex items-center justify-between gap-3 transition-colors',
        variant === 'card'
          ? 'h-14 rounded-lg border border-border bg-background px-3 hover:border-foreground/25'
          : '-mx-1.5 h-14 rounded-lg px-2 hover:bg-muted/45'
      )}
    >
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        <span
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border bg-background"
          style={{ borderColor: project.color }}
        >
          <CollectionIcon
            name={project.icon || (project.isDefault ? 'Inbox' : 'FolderBookmark')}
            className="h-3.5 w-3.5"
            style={{ color: project.color }}
          />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <p className="truncate text-sm font-medium text-foreground">{project.name}</p>
            {project.status !== 'active' && (
              <Badge
                variant={
                  project.status === 'completed'
                    ? 'success'
                    : project.status === 'at_risk'
                      ? 'destructive'
                      : project.status === 'not_started'
                        ? 'secondary'
                        : 'warning'
                }
                className="shrink-0 px-1.5 py-0 text-[10px]"
              >
                {project.status === 'completed'
                  ? 'Done'
                  : project.status === 'at_risk'
                    ? 'At Risk'
                    : project.status === 'not_started'
                      ? 'Not Started'
                      : 'On Hold'}
              </Badge>
            )}
          </div>
          <div className="flex items-center gap-x-1.5 overflow-hidden whitespace-nowrap text-[11px] text-muted-foreground tabular-nums">
            <span className="shrink-0">
              {total === 0 ? 'No tasks' : `${done}/${total} ${total === 1 ? 'task' : 'tasks'}`}
            </span>
            {overdue > 0 ? (
              <span className="shrink-0 font-medium text-destructive">· {overdue} overdue</span>
            ) : inProgress > 0 ? (
              <span className="shrink-0">· {inProgress} active</span>
            ) : null}
            {(() => {
              const label = formatDateRange(project.startDate, project.dueDate);
              if (!label) return null;
              return <span className="truncate">· {label}</span>;
            })()}
          </div>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <div className="h-1.5 w-12 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{ width: `${pct}%`, backgroundColor: project.color }}
          />
        </div>
        <span className="w-8 text-right text-[11px] font-medium text-foreground tabular-nums">
          {pct}%
        </span>
      </div>
    </Link>
  );
}

function DashboardCreateMenu({
  onAddLink,
  onNewCollection,
  onNewProject,
  onNewTask,
  compact = false,
}: {
  onAddLink: () => void;
  onNewCollection: () => void;
  onNewProject: () => void;
  onNewTask: () => void;
  compact?: boolean;
}) {
  return (
    <div className="inline-flex h-9 shrink-0 items-center overflow-hidden rounded-full bg-primary text-primary-foreground shadow-xs">
      <button
        type="button"
        onClick={onAddLink}
        className={cn(
          'inline-flex h-full cursor-pointer items-center gap-1.5 whitespace-nowrap text-sm font-medium transition-colors hover:bg-primary-foreground/10 focus-visible:bg-primary-foreground/15 focus-visible:outline-none',
          compact ? 'px-3 text-xs' : 'pl-4 pr-3'
        )}
      >
        <CircleFadingPlus className={compact ? 'h-3.5 w-3.5 shrink-0' : 'h-4 w-4 shrink-0'} />
        <span>{compact ? 'Add' : 'Add Link'}</span>
      </button>
      <span aria-hidden="true" className="h-4 w-px shrink-0 bg-primary-foreground/20" />
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label="More create actions"
            className={cn(
              'group inline-flex h-full cursor-pointer items-center justify-center transition-colors hover:bg-primary-foreground/10 focus-visible:bg-primary-foreground/15 focus-visible:outline-none',
              compact ? 'w-8' : 'w-9 pr-0.5'
            )}
          >
            <ChevronDown className="h-3.5 w-3.5 transition-transform duration-150 group-data-[state=open]:rotate-180" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60 p-1.5">
          <DropdownMenuLabel className="px-2.5 py-1 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
            Create new
          </DropdownMenuLabel>
          <DropdownMenuSeparator className="my-1" />
          {[
            {
              label: 'New Collection',
              description: 'Organize saved links',
              icon: LibraryBig,
              onSelect: onNewCollection,
            },
            {
              label: 'New Project',
              description: 'Group related tasks',
              icon: FolderBookmark,
              onSelect: onNewProject,
            },
            {
              label: 'New Task',
              description: 'Track an action item',
              icon: ListTodo,
              onSelect: onNewTask,
            },
          ].map(item => {
            const Icon = item.icon;
            return (
              <DropdownMenuItem
                key={item.label}
                onSelect={item.onSelect}
                className="group items-center gap-3 rounded-lg px-2 py-2"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-secondary/40 text-foreground/80 transition-colors group-focus:border-foreground/20 group-focus:bg-background group-focus:text-foreground">
                  <Icon className="h-4 w-4" />
                </span>
                <div className="flex min-w-0 flex-col justify-center">
                  <span className="truncate text-sm font-medium leading-4.5 text-foreground">
                    {item.label}
                  </span>
                  <span className="truncate text-xs leading-4.5 text-muted-foreground">
                    {item.description}
                  </span>
                </div>
              </DropdownMenuItem>
            );
          })}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

export function DashboardClient({
  data: initialData,
  allLinks: initialLinks,
  allTasks: initialTasks,
}: {
  data: DashboardData;
  allLinks: SavedLink[];
  allTasks: Task[];
}) {
  const { openQuickCapture, openCreateCollection, openCreateProject, openCreateTask } =
    useVaultActions();
  const { data: dashboardRes } = useDashboardQuery(initialData);
  const { data: linksRes } = useLinksQuery(initialLinks);
  const { data: tasksRes } = useTasksQuery(initialTasks);
  const { updateTaskStatus } = useTaskMutations();

  const data = dashboardRes?.data ?? initialData;
  const allLinks = linksRes?.data ?? initialLinks;
  const allTasks = tasksRes?.data ?? initialTasks;

  const [globalQuery, setGlobalQuery] = React.useState('');
  const libraryTab = useUIStore(s => s.dashboardLibraryTab);
  const setLibraryTab = useUIStore(s => s.setDashboardLibraryTab);

  const searchResults = React.useMemo(() => {
    const q = globalQuery.trim().toLowerCase();
    if (!q) return null;

    const matchedLinks = allLinks.filter(l => {
      const hay = [
        l.title ?? '',
        l.url,
        l.platform,
        l.sourceName ?? '',
        l.sourceType,
        l.notes ?? '',
        l.collectionName,
        ...(l.collections?.map(c => c.name) ?? []),
        ...l.tags.map(t => t.name),
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });

    const matchedProjects = data.projects.filter(p => {
      const hay = [p.name, p.description ?? '', p.status].join(' ').toLowerCase();
      return hay.includes(q);
    });

    const matchedTasks = allTasks.filter(t => {
      const hay = [
        t.title,
        t.description ?? '',
        ...getTaskProjects(t).map(p => p.name),
        ...getTaskLinks(t).flatMap(link => [link.title ?? '', link.sourceName ?? '']),
        t.collectionName ?? '',
        ...(t.collections?.map(c => c.name) ?? []),
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });

    return { matchedLinks, matchedProjects, matchedTasks };
  }, [globalQuery, allLinks, allTasks, data.projects]);

  const handleMarkDone = async (taskId: string) => {
    try {
      await updateTaskStatus(taskId, 'done');
      toast.success('Task marked complete');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to update task.');
    }
  };

  const activeCollectionsCount = data.collections.filter(c => c.itemCount > 0).length;
  const totalProjects = data.stats.totalProjects ?? data.projects.length;
  const activeProjects =
    data.stats.activeProjects ?? data.projects.filter(p => p.status === 'active').length;
  const onHoldProjects =
    data.stats.onHoldProjects ?? data.projects.filter(p => p.status === 'on_hold').length;
  const completedProjects =
    data.stats.completedProjects ?? data.projects.filter(p => p.status === 'completed').length;

  const statItems = [
    {
      label: 'Saved Links',
      value: data.stats.totalLinks,
      detail:
        data.stats.totalLinks === 0
          ? 'No links saved yet'
          : data.stats.favoriteLinks > 0
            ? `${data.stats.favoriteLinks} favorites`
            : data.stats.unannotatedLinks > 0
              ? `${data.stats.unannotatedLinks} need notes`
              : 'All annotated',
      detailTone: 'muted' as const,
      icon: Bookmark,
      href: '/library',
    },
    {
      label: 'Collections',
      value: data.stats.totalCollections,
      detail: `${activeCollectionsCount} with saved links`,
      detailTone: 'muted' as const,
      icon: LibraryBig,
      href: '/collections',
    },
    {
      label: 'Projects',
      value: totalProjects,
      detail:
        activeProjects > 0
          ? onHoldProjects > 0
            ? `${activeProjects} active · ${onHoldProjects} on hold`
            : `${activeProjects} active`
          : completedProjects > 0
            ? `${completedProjects} completed`
            : 'No active projects',
      detailTone: 'muted' as const,
      icon: FolderBookmark,
      href: '/projects',
    },
    {
      label: 'Open Tasks',
      value: data.stats.pendingTasks,
      detail:
        data.stats.overdueTasks > 0
          ? `${data.stats.overdueTasks} overdue`
          : data.stats.dueSoonTasks > 0
            ? `${data.stats.dueSoonTasks} due this week`
            : `${data.stats.completedTasks} completed`,
      detailTone:
        data.stats.overdueTasks > 0
          ? ('danger' as const)
          : data.stats.dueSoonTasks > 0
            ? ('warning' as const)
            : ('muted' as const),
      icon: ListChecks,
      href: '/tasks',
    },
  ];

  const totalTasks = data.stats.pendingTasks + data.stats.completedTasks;
  const totalCategorized =
    data.categoryCounts.video + data.categoryCounts.post + data.categoryCounts.reading;
  const populatedCollections = [...data.collections]
    .filter(c => c.itemCount > 0)
    .sort((a, b) => b.itemCount - a.itemCount || a.name.localeCompare(b.name));
  const topCollections = (
    populatedCollections.length > 0
      ? populatedCollections
      : [...data.collections].sort((a, b) => a.name.localeCompare(b.name))
  ).slice(0, MAX_DASHBOARD_ITEMS);

  const visibleRecentLinks = data.recentlySavedLinks.slice(0, MAX_DASHBOARD_ITEMS);
  const visibleSources = data.topSources.slice(0, MAX_DASHBOARD_ITEMS);

  const projectOverdueTasks = data.projects.reduce((sum, p) => sum + p.taskCounts.overdue, 0);
  const remainingLinks = Math.max(0, data.stats.totalLinks - visibleRecentLinks.length);
  const remainingCollections = Math.max(0, data.collections.length - topCollections.length);
  const remainingSources = Math.max(0, data.topSources.length - visibleSources.length);

  return (
    <div className="space-y-6">
      <PageHeader
        heading="Dashboard"
        subheading="Links, projects, and tasks at a glance."
        actionsClassName="hidden sm:flex"
        actions={
          <DashboardCreateMenu
            onAddLink={() => openQuickCapture()}
            onNewCollection={openCreateCollection}
            onNewProject={openCreateProject}
            onNewTask={() => openCreateTask()}
          />
        }
      />

      <div className="flex items-center gap-2 sm:block">
        <div className="relative min-w-0 flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={globalQuery}
            onChange={e => setGlobalQuery(e.target.value)}
            placeholder="Search links, projects, and tasks..."
            className="h-9 bg-card pl-10 pr-9"
          />
          {globalQuery && (
            <button
              type="button"
              onClick={() => setGlobalQuery('')}
              aria-label="Clear global search"
              className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="sm:hidden">
          <DashboardCreateMenu
            compact
            onAddLink={() => openQuickCapture()}
            onNewCollection={openCreateCollection}
            onNewProject={openCreateProject}
            onNewTask={() => openCreateTask()}
          />
        </div>
      </div>

      {searchResults ? (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle>
              Search results ({searchResults.matchedLinks.length} links,{' '}
              {searchResults.matchedProjects.length} projects, {searchResults.matchedTasks.length}{' '}
              tasks)
            </CardTitle>
            <button
              type="button"
              onClick={() => setGlobalQuery('')}
              className="text-xs text-foreground underline-offset-4 hover:underline cursor-pointer"
            >
              Close search
            </button>
          </CardHeader>
          <CardContent className="space-y-4">
            {searchResults.matchedLinks.length === 0 &&
            searchResults.matchedProjects.length === 0 &&
            searchResults.matchedTasks.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">
                No links, projects, or tasks matched &ldquo;{globalQuery}&rdquo;.
              </p>
            ) : (
              <>
                {searchResults.matchedProjects.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Matching Projects
                    </h3>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                      {searchResults.matchedProjects.slice(0, 6).map(project => (
                        <CompactProjectRow key={project.id} project={project} variant="card" />
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  <div className="min-w-0 space-y-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Matching Links
                    </h3>
                    {searchResults.matchedLinks.length === 0 ? (
                      <p className="text-xs text-muted-foreground">No matching links.</p>
                    ) : (
                      searchResults.matchedLinks
                        .slice(0, 6)
                        .map(l => <CompactLinkRow key={l.id} link={l} />)
                    )}
                  </div>
                  <div className="min-w-0 space-y-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Matching Tasks
                    </h3>
                    {searchResults.matchedTasks.length === 0 ? (
                      <p className="text-xs text-muted-foreground">No matching tasks.</p>
                    ) : (
                      searchResults.matchedTasks
                        .slice(0, 6)
                        .map(t => (
                          <CompactTaskRow key={t.id} task={t} onComplete={handleMarkDone} />
                        ))
                    )}
                  </div>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      ) : null}

      <div className="grid grid-cols-2 overflow-hidden rounded-xl border border-border bg-card lg:grid-cols-4">
        {statItems.map((stat, index) => {
          const Icon = stat.icon;
          return (
            <Link
              key={stat.label}
              href={stat.href}
              className={cn(
                'group p-4 sm:p-5 transition-colors hover:bg-muted/40 border-border',
                index < 2 && 'border-b lg:border-b-0',
                index % 2 === 0 && 'border-r',
                index < 3 && 'lg:border-r'
              )}
            >
              <div className="flex items-center justify-between text-muted-foreground">
                <span className="text-xs font-medium">{stat.label}</span>
                <Icon className="h-3.5 w-3.5 transition-colors group-hover:text-foreground" />
              </div>
              <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums">
                {stat.value}
              </p>
              <p
                className={cn(
                  'mt-1 text-[11px] font-medium tabular-nums',
                  stat.detailTone === 'danger'
                    ? 'text-destructive'
                    : stat.detailTone === 'warning'
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-muted-foreground'
                )}
              >
                {stat.detail}
              </p>
            </Link>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="flex h-104 flex-col">
          <CardHeader className="flex h-14 shrink-0 flex-row items-center justify-between gap-2 space-y-0">
            <div className="flex min-w-0 flex-nowrap items-center gap-2">
              <CardTitle className="truncate">Recent Links</CardTitle>
              {data.stats.unannotatedLinks > 0 && (
                <Badge
                  variant="secondary"
                  className="shrink-0 whitespace-nowrap text-[11px] font-normal tabular-nums"
                >
                  {data.stats.unannotatedLinks} without notes
                </Badge>
              )}
            </div>
            <Link
              href="/library"
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-medium text-foreground underline-offset-4 hover:underline"
            >
              Library
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="flex min-h-0 flex-1 flex-col overflow-hidden">
            {visibleRecentLinks.length === 0 ? (
              <div className="flex flex-1 items-center justify-center">
                <SectionEmptyPlaceholder
                  icon={Bookmark}
                  title="No links yet"
                  description="Click Add Link above to save your first Reel, post, or article."
                />
              </div>
            ) : (
              <>
                <div className="space-y-2.5">
                  {visibleRecentLinks.map(link => (
                    <CompactLinkRow key={link.id} link={link} />
                  ))}
                </div>
                <OverflowFooterLink remaining={remainingLinks} label="in Library" href="/library" />
              </>
            )}
          </CardContent>
        </Card>

        <Card className="flex h-104 flex-col">
          <CardHeader className="flex h-14 shrink-0 flex-row items-center justify-between gap-2 space-y-0">
            <div className="flex min-w-0 flex-nowrap items-center gap-2">
              <CardTitle className="truncate">Action Queue</CardTitle>
              {totalTasks > 0 && (
                <Badge
                  variant="secondary"
                  className="shrink-0 whitespace-nowrap text-[11px] font-normal tabular-nums"
                >
                  {data.stats.completedTasks}/{totalTasks} done
                </Badge>
              )}
            </div>
            <Link
              href="/tasks"
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-medium text-foreground underline-offset-4 hover:underline"
            >
              Tasks
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="flex min-h-0 flex-1 flex-col overflow-hidden">
            <ActionQueueChart tasks={allTasks} stats={data.stats} />
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="flex h-93 flex-col">
          <CardHeader className="flex h-14 shrink-0 flex-row items-center justify-between gap-2 space-y-0">
            <div className="flex min-w-0 flex-nowrap items-center gap-2">
              <CardTitle className="truncate">Projects</CardTitle>
              {projectOverdueTasks > 0 ? (
                <Badge
                  variant="destructive"
                  className="shrink-0 whitespace-nowrap text-[11px] font-normal tabular-nums"
                >
                  {projectOverdueTasks} overdue
                </Badge>
              ) : (
                activeProjects > 0 && (
                  <Badge
                    variant="secondary"
                    className="shrink-0 whitespace-nowrap text-[11px] font-normal tabular-nums"
                  >
                    {activeProjects} active
                  </Badge>
                )
              )}
            </div>
            <Link
              href="/projects"
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-medium text-foreground underline-offset-4 hover:underline"
            >
              All projects
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="flex min-h-0 flex-1 flex-col overflow-hidden">
            <ProjectsChart
              projects={data.projects}
              totalProjects={totalProjects}
              activeProjects={activeProjects}
              overdueTasks={projectOverdueTasks}
            />
          </CardContent>
        </Card>

        <Card className="flex h-93 flex-col">
          <CardHeader className="flex h-14 shrink-0 flex-row items-center justify-between gap-2 space-y-0">
            <CardTitle className="truncate">Collections &amp; Sources</CardTitle>
            <Link
              href={libraryTab === 'collections' ? '/collections' : '/settings'}
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-medium text-foreground underline-offset-4 hover:underline"
            >
              {libraryTab === 'collections' ? 'All collections' : 'Manage sources'}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="flex min-h-0 flex-1 flex-col overflow-hidden">
            {totalCategorized > 0 && (
              <div className="shrink-0 space-y-2 pb-3">
                <div className="flex h-1.5 w-full gap-0.5 overflow-hidden rounded-full bg-muted">
                  {[
                    { key: 'video' as const, tone: 'bg-foreground' },
                    { key: 'post' as const, tone: 'bg-foreground/45' },
                    { key: 'reading' as const, tone: 'bg-foreground/20' },
                  ].map(segment => {
                    const count = data.categoryCounts[segment.key];
                    if (count === 0) return null;
                    return (
                      <div
                        key={segment.key}
                        className={cn('h-full rounded-full transition-all', segment.tone)}
                        style={{ width: `${(count / totalCategorized) * 100}%` }}
                      />
                    );
                  })}
                </div>

                <div className="flex items-center justify-between gap-x-2 overflow-hidden whitespace-nowrap text-xs">
                  {SOURCE_TYPE_OPTIONS.map((opt, idx) => {
                    const count = data.categoryCounts[opt.id];
                    const pct =
                      totalCategorized > 0 ? Math.round((count / totalCategorized) * 100) : 0;
                    const dotTone =
                      idx === 0
                        ? 'bg-foreground'
                        : idx === 1
                          ? 'bg-foreground/45'
                          : 'bg-foreground/20';
                    return (
                      <div
                        key={opt.id}
                        className="inline-flex shrink-0 items-center gap-1.5 tabular-nums"
                      >
                        <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', dotTone)} />
                        <span className="text-muted-foreground">{opt.shortLabel}</span>
                        <span className="font-semibold text-foreground">{count}</span>
                        <span className="hidden text-[11px] text-muted-foreground sm:inline">
                          ({pct}%)
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <Tabs
              value={libraryTab}
              onValueChange={v => setLibraryTab(v as 'collections' | 'sources')}
              className={cn(
                'flex min-h-0 flex-1 flex-col',
                totalCategorized > 0 && 'border-t border-border/60 pt-3'
              )}
            >
              <div className="flex shrink-0 items-center justify-between gap-2">
                <TabsList className="h-7 p-0.5">
                  <TabsTrigger value="collections" className="px-2.5 py-0.5 text-[11px]">
                    Collections
                  </TabsTrigger>
                  <TabsTrigger value="sources" className="px-2.5 py-0.5 text-[11px]">
                    Top Sources
                  </TabsTrigger>
                </TabsList>
                <span className="shrink-0 whitespace-nowrap text-[11px] font-medium text-muted-foreground tabular-nums">
                  {libraryTab === 'collections'
                    ? `${activeCollectionsCount}/${data.collections.length} active`
                    : `${totalCategorized} total`}
                </span>
              </div>

              <TabsContent
                value="collections"
                className="mt-2 min-h-0 flex-1 flex-col data-[state=active]:flex"
              >
                {topCollections.length === 0 ? (
                  <div className="flex flex-1 items-center justify-center">
                    <SectionEmptyPlaceholder
                      icon={LibraryBig}
                      title="No collections yet"
                      description="Create a collection to organize your saved links."
                    />
                  </div>
                ) : (
                  <>
                    <div className="divide-y divide-border/60">
                      {topCollections.map(col => (
                        <Link
                          key={col.id}
                          href={`/collections/${col.id}`}
                          className="-mx-1.5 flex h-11 items-center justify-between gap-3 rounded-lg px-2 transition-colors hover:bg-muted/45"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span
                              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border bg-background"
                              style={{ borderColor: col.color }}
                            >
                              <CollectionIcon
                                name={col.icon}
                                className="h-3 w-3"
                                style={{ color: col.color }}
                              />
                            </span>
                            <span className="truncate text-sm font-medium text-foreground">
                              {col.name}
                            </span>
                          </div>
                          <div className="flex shrink-0 items-center gap-2.5 tabular-nums">
                            <span className="hidden text-[11px] text-muted-foreground sm:inline">
                              {col.sourceCounts.video}v · {col.sourceCounts.post}p ·{' '}
                              {col.sourceCounts.reading}r
                            </span>
                            <Badge variant="secondary" className="px-2 py-0 text-[11px]">
                              {col.itemCount}
                            </Badge>
                          </div>
                        </Link>
                      ))}
                    </div>
                    <OverflowFooterLink
                      remaining={remainingCollections}
                      label={remainingCollections === 1 ? 'collection' : 'collections'}
                      href="/collections"
                    />
                  </>
                )}
              </TabsContent>

              <TabsContent
                value="sources"
                className="mt-2 min-h-0 flex-1 flex-col data-[state=active]:flex"
              >
                {visibleSources.length === 0 ? (
                  <div className="flex flex-1 items-center justify-center">
                    <SectionEmptyPlaceholder
                      icon={BarChart3}
                      title="No sources yet"
                      description="Save a link to see your top sources here."
                    />
                  </div>
                ) : (
                  <>
                    <div className="divide-y divide-border/60">
                      {visibleSources.map(src => {
                        const share =
                          totalCategorized > 0
                            ? Math.round((src.count / totalCategorized) * 100)
                            : 0;
                        return (
                          <Link
                            key={src.id}
                            href={`/library?source=${encodeURIComponent(src.id)}`}
                            className="-mx-1.5 flex h-11 items-center justify-between gap-3 rounded-lg px-2 transition-colors hover:bg-muted/45"
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-border/80 bg-background">
                                <CollectionIcon
                                  name={src.icon}
                                  className="h-3 w-3"
                                  style={{ color: src.color }}
                                />
                              </span>
                              <span className="truncate text-sm font-medium text-foreground">
                                {src.name}
                              </span>
                            </div>
                            <div className="flex shrink-0 items-center gap-2 tabular-nums">
                              <span className="text-[11px] text-muted-foreground">{share}%</span>
                              <Badge variant="secondary" className="px-2 py-0 text-[11px]">
                                {src.count}
                              </Badge>
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                    <OverflowFooterLink
                      remaining={remainingSources}
                      label={remainingSources === 1 ? 'source' : 'sources'}
                      href="/settings"
                    />
                  </>
                )}
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
