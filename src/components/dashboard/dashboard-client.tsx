'use client';

import * as React from 'react';
import Link from 'next/link';
import { format, formatDistanceToNow, isBefore, startOfDay } from 'date-fns';
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  CircleFadingPlus,
  Bookmark,
  CalendarDays,
  CircleCheck,
  Heart,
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
import type { DashboardData, SavedLink, Task } from '@/types';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { PageHeader } from '@/components/page-header';
import { SOURCE_TYPE_OPTIONS } from '@/constants/sources.constant';
import { CollectionIcon } from '@/components/collections/collection-icon';
import { LinkThumbnail } from '@/components/links/link-thumbnail';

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
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-background p-2.5 transition-colors hover:border-foreground/25">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <Link href={`/library/${link.id}`} className="shrink-0">
          <LinkThumbnail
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
          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: link.collectionColor }}
              />
              {link.collectionName}
            </span>
            <span>· {platformName}</span>
            {!link.notes?.trim() && (
              <span className="text-amber-600 dark:text-amber-400">· Needs notes</span>
            )}
            {link.tasks.length > 0 && (
              <span className="tabular-nums">
                · {link.tasks.length} {link.tasks.length === 1 ? 'task' : 'tasks'}
              </span>
            )}
            <span className="tabular-nums">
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
    <div className="flex items-start justify-between gap-3 rounded-lg border border-border bg-background p-2.5">
      <div className="flex min-w-0 flex-1 items-start gap-2.5">
        {task.status !== 'done' && onComplete ? (
          <button
            type="button"
            onClick={() => onComplete(task.id)}
            aria-label={`Mark "${task.title}" done`}
            className="mt-0.5 shrink-0 text-muted-foreground hover:text-emerald-600 cursor-pointer"
          >
            <Timer className="h-4 w-4" />
          </button>
        ) : (
          <CircleCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
        )}
        <div className="min-w-0 flex-1">
          <button
            type="button"
            onClick={() => openEditTask(task)}
            className={cn(
              'block w-full truncate text-left text-sm font-medium hover:opacity-75 cursor-pointer',
              task.status === 'done' && 'line-through text-muted-foreground'
            )}
          >
            {task.title}
          </button>
          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
            <Badge
              variant={
                task.priority === 'high'
                  ? 'destructive'
                  : task.priority === 'medium'
                    ? 'warning'
                    : 'secondary'
              }
              className="text-[10px] px-1.5 py-0 capitalize"
            >
              {task.priority}
            </Badge>
            {task.dueDate && (
              <span
                className={cn(
                  'inline-flex items-center gap-1 tabular-nums',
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
                className="truncate max-w-[200px] text-foreground underline-offset-4 hover:underline"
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

export function DashboardClient({
  data: initialData,
  allLinks: initialLinks,
  allTasks: initialTasks,
}: {
  data: DashboardData;
  allLinks: SavedLink[];
  allTasks: Task[];
}) {
  const { openQuickCapture, openCreateCollection, openCreateTask } = useVaultActions();
  const { data: dashboardRes } = useDashboardQuery(initialData);
  const { data: linksRes } = useLinksQuery(initialLinks);
  const { data: tasksRes } = useTasksQuery(initialTasks);
  const { updateTaskStatus } = useTaskMutations();

  const data = dashboardRes?.data ?? initialData;
  const allLinks = linksRes?.data ?? initialLinks;
  const allTasks = tasksRes?.data ?? initialTasks;

  const [globalQuery, setGlobalQuery] = React.useState('');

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
        ...l.tags.map(t => t.name),
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });

    const matchedTasks = allTasks.filter(t => {
      const hay = [
        t.title,
        t.description ?? '',
        t.linkTitle ?? '',
        t.linkSourceName ?? '',
        t.collectionName ?? '',
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });

    return { matchedLinks, matchedTasks };
  }, [globalQuery, allLinks, allTasks]);

  const handleMarkDone = async (taskId: string) => {
    try {
      await updateTaskStatus(taskId, 'done');
      toast.success('Task marked complete');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to update task.');
    }
  };

  const activeCollectionsCount = data.collections.filter(c => c.itemCount > 0).length;
  const favPct =
    data.stats.totalLinks > 0
      ? Math.round((data.stats.favoriteLinks / data.stats.totalLinks) * 100)
      : 0;

  const statItems = [
    {
      label: 'Saved Links',
      value: data.stats.totalLinks,
      detail:
        data.stats.pinnedLinks > 0
          ? `${data.stats.pinnedLinks} pinned`
          : data.stats.unannotatedLinks > 0
            ? `${data.stats.unannotatedLinks} need notes`
            : 'All annotated',
      detailTone: 'muted' as const,
      icon: Bookmark,
      href: '/library',
    },
    {
      label: 'Favorites',
      value: data.stats.favoriteLinks,
      detail: data.stats.totalLinks > 0 ? `${favPct}% of library` : 'No links saved yet',
      detailTone: 'muted' as const,
      icon: Heart,
      href: '/favorites',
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
  const topCollections = [...data.collections]
    .sort((a, b) => b.itemCount - a.itemCount || a.name.localeCompare(b.name))
    .slice(0, 5);

  return (
    <div className="space-y-6">
      <PageHeader
        heading="Dashboard"
        subheading="Links, notes, and tasks at a glance."
        actionsClassName="hidden sm:flex"
        actions={
          <>
            <Button type="button" onClick={() => openQuickCapture()}>
              <CircleFadingPlus className="h-4 w-4" />
              Add Link
            </Button>
            <Button type="button" variant="outline" onClick={openCreateCollection}>
              <LibraryBig className="h-4 w-4" />
              New Collection
            </Button>
            <Button type="button" variant="outline" onClick={() => openCreateTask()}>
              <ListTodo className="h-4 w-4" />
              New Task
            </Button>
          </>
        }
      />

      <div className="space-y-2.5 sm:space-y-0">
        <div className="relative max-w-sm">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={globalQuery}
            onChange={e => setGlobalQuery(e.target.value)}
            placeholder="Search links, collections, and tasks..."
            className="h-9 pl-10 pr-9 bg-card"
          />
          {globalQuery && (
            <button
              type="button"
              onClick={() => setGlobalQuery('')}
              aria-label="Clear global search"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-3 gap-2 sm:hidden">
          <Button
            type="button"
            size="sm"
            onClick={() => openQuickCapture()}
            className="h-9 w-full px-2.5 text-xs"
          >
            <CircleFadingPlus className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Link</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={openCreateCollection}
            className="h-9 w-full px-2.5 text-xs"
          >
            <LibraryBig className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Collection</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => openCreateTask()}
            className="h-9 w-full px-2.5 text-xs"
          >
            <ListTodo className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Task</span>
          </Button>
        </div>
      </div>

      {searchResults ? (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle>
              Search results ({searchResults.matchedLinks.length} links,{' '}
              {searchResults.matchedTasks.length} tasks)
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
            {searchResults.matchedLinks.length === 0 && searchResults.matchedTasks.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">
                No links or tasks matched &ldquo;{globalQuery}&rdquo;.
              </p>
            ) : (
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
                      .map(t => <CompactTaskRow key={t.id} task={t} onComplete={handleMarkDone} />)
                  )}
                </div>
              </div>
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
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <CardTitle>Recent Links</CardTitle>
              {data.stats.unannotatedLinks > 0 && (
                <Badge
                  variant="secondary"
                  className="shrink-0 text-[11px] font-normal tabular-nums"
                >
                  {data.stats.unannotatedLinks} without notes
                </Badge>
              )}
            </div>
            <Link
              href="/library"
              className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-foreground underline-offset-4 hover:underline"
            >
              Library
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {data.recentlySavedLinks.length === 0 ? (
              <SectionEmptyPlaceholder
                icon={Bookmark}
                title="No links yet"
                description="Click Add Link above to save your first Reel, post, or article."
              />
            ) : (
              data.recentlySavedLinks.map(link => <CompactLinkRow key={link.id} link={link} />)
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <CardTitle>Action Queue</CardTitle>
              {totalTasks > 0 && (
                <Badge
                  variant="secondary"
                  className="shrink-0 text-[11px] font-normal tabular-nums"
                >
                  {data.stats.completedTasks}/{totalTasks} done
                </Badge>
              )}
            </div>
            <Link
              href="/tasks"
              className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-foreground underline-offset-4 hover:underline"
            >
              Tasks
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="space-y-2">
            {data.actionTasks.length === 0 ? (
              <SectionEmptyPlaceholder
                icon={ListChecks}
                title="All caught up"
                description="Tasks linked to saved links or upcoming due dates appear here."
              />
            ) : (
              data.actionTasks.map(task => (
                <CompactTaskRow key={task.id} task={task} onComplete={handleMarkDone} />
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="flex flex-col">
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
            <CardTitle>Library Breakdown</CardTitle>
            <Link
              href="/settings"
              className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              Manage sources
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent
            className={cn(
              'space-y-4',
              totalCategorized === 0 && 'flex flex-1 items-center justify-center'
            )}
          >
            {totalCategorized === 0 ? (
              <SectionEmptyPlaceholder
                icon={BarChart3}
                title="No breakdown yet"
                description="Save your first link to see format and source metrics here."
              />
            ) : (
              <>
                <div className="space-y-3">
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

                  <div className="grid grid-cols-3 gap-3">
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
                        <div key={opt.id} className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                            <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', dotTone)} />
                            <span className="truncate">{opt.shortLabel}</span>
                          </div>
                          <p className="text-sm font-semibold tabular-nums text-foreground">
                            {count}{' '}
                            <span className="text-[11px] font-normal text-muted-foreground">
                              ({pct}%)
                            </span>
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2 border-t border-border/60 pt-3.5">
                  <div className="flex items-center justify-between text-[11px] font-medium text-muted-foreground">
                    <span>Top Sources</span>
                    <span className="tabular-nums">{totalCategorized} total</span>
                  </div>
                  {data.topSources.length === 0 ? (
                    <p className="text-xs text-muted-foreground">No sources assigned yet.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {data.topSources.map(src => {
                        const share =
                          totalCategorized > 0
                            ? Math.round((src.count / totalCategorized) * 100)
                            : 0;
                        return (
                          <Link
                            key={src.id}
                            href={`/library?source=${encodeURIComponent(src.id)}`}
                            className="flex items-center justify-between gap-3 rounded-lg border border-border/70 bg-background px-3 py-2 transition-colors hover:border-foreground/25"
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-border/80 bg-card">
                                <CollectionIcon
                                  name={src.icon}
                                  className="h-3.5 w-3.5"
                                  style={{ color: src.color }}
                                />
                              </span>
                              <span className="truncate text-xs font-medium text-foreground">
                                {src.name}
                              </span>
                            </div>
                            <div className="flex shrink-0 items-center gap-2">
                              <span className="text-[11px] text-muted-foreground tabular-nums">
                                {share}%
                              </span>
                              <Badge variant="secondary" className="tabular-nums">
                                {src.count}
                              </Badge>
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              </>
            )}
          </CardContent>
        </Card>

        <Card className="flex flex-col">
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle>Active Collections</CardTitle>
            <Link
              href="/collections"
              className="inline-flex items-center gap-1 text-xs font-medium text-foreground underline-offset-4 hover:underline"
            >
              All collections
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent
            className={cn(
              'space-y-2',
              topCollections.length === 0 && 'flex flex-1 items-center justify-center'
            )}
          >
            {topCollections.length === 0 ? (
              <SectionEmptyPlaceholder
                icon={LibraryBig}
                title="No collections yet"
                description="Create a collection to organize your saved links."
              />
            ) : (
              topCollections.map(col => (
                <Link
                  key={col.id}
                  href={`/collections/${col.id}`}
                  className="flex items-center justify-between gap-3 rounded-lg border border-border bg-background px-3 py-2 transition-colors hover:border-foreground/25"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border bg-card"
                      style={{ borderColor: col.color }}
                    >
                      <CollectionIcon
                        name={col.icon}
                        className="h-3.5 w-3.5"
                        style={{ color: col.color }}
                      />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">{col.name}</p>
                      <p className="truncate text-[11px] text-muted-foreground tabular-nums">
                        {col.sourceCounts.video} video · {col.sourceCounts.post} posts ·{' '}
                        {col.sourceCounts.reading} reading
                      </p>
                    </div>
                  </div>
                  <Badge variant="secondary" className="shrink-0 tabular-nums">
                    {col.itemCount}
                  </Badge>
                </Link>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
