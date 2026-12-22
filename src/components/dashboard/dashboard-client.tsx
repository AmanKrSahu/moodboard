'use client';

import * as React from 'react';
import Link from 'next/link';
import { format, formatDistanceToNow, isBefore, startOfDay } from 'date-fns';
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
import { useVaultActions } from '@/components/vault/vault-action-context';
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
            {task.projectId && task.projectName && !task.projectIsDefault && (
              <Link
                href={`/projects/${task.projectId}`}
                className="inline-flex max-w-35 min-w-0 items-center gap-1 text-muted-foreground hover:text-foreground"
              >
                <span
                  className="h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{ backgroundColor: task.projectColor ?? '#64748B' }}
                />
                <span className="truncate">{task.projectName}</span>
              </Link>
            )}
            {task.dueDate && (
              <span
                className={cn(
                  'inline-flex shrink-0 items-center gap-1 tabular-nums',
                  task.status !== 'done' &&
                    isBefore(new Date(task.dueDate), startOfDay(new Date())) &&
                    'font-medium text-destructive'
                )}
              >
                <CalendarDays className="h-3 w-3" />
                {format(new Date(task.dueDate), 'MMM d')}
              </span>
            )}
            {task.linkId && task.linkUrl && (
              <Link
                href={`/library/${task.linkId}`}
                className="min-w-0 truncate text-foreground underline-offset-4 hover:underline"
              >
                {getLinkDisplayTitle(task.linkTitle, task.linkUrl)}
              </Link>
            )}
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
                variant={project.status === 'completed' ? 'success' : 'warning'}
                className="shrink-0 px-1.5 py-0 text-[10px]"
              >
                {project.status === 'completed' ? 'Done' : 'On Hold'}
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
            {project.dueDate && (
              <span className="truncate">· {format(new Date(project.dueDate), 'MMM d')}</span>
            )}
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
  const [libraryTab, setLibraryTab] = React.useState<'collections' | 'sources'>('collections');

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
        t.projectName ?? '',
        t.linkTitle ?? '',
        t.linkSourceName ?? '',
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
  const visibleActionTasks = data.actionTasks.slice(0, MAX_DASHBOARD_ITEMS);
  const visibleSources = data.topSources.slice(0, MAX_DASHBOARD_ITEMS);

  const topProjects = React.useMemo(() => {
    const statusRank: Record<Project['status'], number> = {
      active: 0,
      on_hold: 1,
      completed: 2,
    };

    const customOrPopulated = data.projects.filter(
      p => !p.isDefault || p.taskCounts.total > 0 || data.projects.length === 1
    );

    return [...customOrPopulated]
      .sort((a, b) => {
        const sDiff = statusRank[a.status] - statusRank[b.status];
        if (sDiff !== 0) return sDiff;
        if (a.isDefault !== b.isDefault) return a.isDefault ? 1 : -1;
        if (a.taskCounts.overdue !== b.taskCounts.overdue) {
          return b.taskCounts.overdue - a.taskCounts.overdue;
        }
        const aOpen = a.taskCounts.todo + a.taskCounts.in_progress;
        const bOpen = b.taskCounts.todo + b.taskCounts.in_progress;
        if (aOpen !== bOpen) return bOpen - aOpen;
        if (a.dueDate && b.dueDate) {
          return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
        }
        if (a.dueDate) return -1;
        if (b.dueDate) return 1;
        return a.name.localeCompare(b.name);
      })
      .slice(0, MAX_DASHBOARD_ITEMS);
  }, [data.projects]);

  const projectOverdueTasks = data.projects.reduce((sum, p) => sum + p.taskCounts.overdue, 0);
  const remainingLinks = Math.max(0, data.stats.totalLinks - visibleRecentLinks.length);
  const remainingTasks = Math.max(0, data.stats.pendingTasks - visibleActionTasks.length);
  const remainingProjects = Math.max(0, data.projects.length - topProjects.length);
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
            {visibleActionTasks.length === 0 ? (
              <div className="flex flex-1 items-center justify-center">
                <SectionEmptyPlaceholder
                  icon={ListChecks}
                  title="All caught up"
                  description="Tasks linked to saved links or upcoming due dates appear here."
                />
              </div>
            ) : (
              <>
                <div className="space-y-2.5">
                  {visibleActionTasks.map(task => (
                    <CompactTaskRow key={task.id} task={task} onComplete={handleMarkDone} />
                  ))}
                </div>
                <OverflowFooterLink
                  remaining={remainingTasks}
                  label={remainingTasks === 1 ? 'open task' : 'open tasks'}
                  href="/tasks"
                />
              </>
            )}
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
            {topProjects.length === 0 ? (
              <div className="flex flex-1 items-center justify-center">
                <SectionEmptyPlaceholder
                  icon={FolderBookmark}
                  title="No projects yet"
                  description="Create a project to group tasks and monitor progress."
                />
              </div>
            ) : (
              <>
                <div className="divide-y divide-border/60">
                  {topProjects.map(project => (
                    <CompactProjectRow key={project.id} project={project} />
                  ))}
                </div>
                <OverflowFooterLink
                  remaining={remainingProjects}
                  label={remainingProjects === 1 ? 'project' : 'projects'}
                  href="/projects"
                />
              </>
            )}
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
