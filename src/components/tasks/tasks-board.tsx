'use client';

import * as React from 'react';
import Link from 'next/link';
import { format, isBefore, isAfter, addDays, startOfDay, endOfDay } from 'date-fns';
import {
  ArrowRight,
  ArrowUpRight,
  CircleFadingPlus,
  CalendarDays,
  ChevronDown,
  Columns3,
  Ellipsis,
  LayoutList,
  ListChecks,
  ListFilter,
  Search,
  SquarePen,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from '@/components/ui/toast';
import { getLinkDisplayTitle } from '@/lib/utils/source';
import { SourceTypeIcon } from '@/components/links/link-thumbnail';
import { TASK_COLUMNS } from '@/constants/tasks.constant';
import { useCollectionsQuery, useTaskMutations, useTasksQuery } from '@/hooks/api/use-vault';
import { useVaultActions } from '@/components/vault/vault-action-context';
import type { Collection, Task, TaskPriority, TaskStatus } from '@/types';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { CollectionIcon } from '@/components/collections/collection-icon';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

type DueFilter = 'all' | 'overdue' | 'due_soon' | 'no_due_date';

function priorityBadgeVariant(priority: TaskPriority): 'destructive' | 'warning' | 'secondary' {
  if (priority === 'high') return 'destructive';
  if (priority === 'medium') return 'warning';
  return 'secondary';
}

function statusLabel(status: TaskStatus): string {
  if (status === 'in_progress') return 'In Progress';
  if (status === 'done') return 'Done';
  return 'Todo';
}

export function TasksBoard({
  initialTasks,
  collections: initialCollections,
}: {
  initialTasks: Task[];
  collections: Collection[];
}) {
  const { openCreateTask, openEditTask, sources } = useVaultActions();
  const { data: tasksResponse } = useTasksQuery(initialTasks);
  const { data: collectionsResponse } = useCollectionsQuery(initialCollections);
  const { updateTask, updateTaskStatus, deleteTask } = useTaskMutations();
  const collections = React.useMemo(
    () => collectionsResponse?.data ?? initialCollections,
    [collectionsResponse?.data, initialCollections]
  );
  const serverTasks = React.useMemo(
    () => tasksResponse?.data ?? initialTasks,
    [tasksResponse?.data, initialTasks]
  );

  const [overrides, setOverrides] = React.useState<{
    base: Task[];
    patches: Record<string, Partial<Task>>;
    deletedIds: string[];
  }>({ base: serverTasks, patches: {}, deletedIds: [] });

  const tasks = React.useMemo(() => {
    const activePatches = overrides.base === serverTasks ? overrides.patches : {};
    const activeDeleted = overrides.base === serverTasks ? overrides.deletedIds : [];
    const deletedSet = new Set(activeDeleted);

    return serverTasks
      .filter(t => !deletedSet.has(t.id))
      .map(t => (activePatches[t.id] ? { ...t, ...activePatches[t.id] } : t));
  }, [serverTasks, overrides]);

  const [viewMode, setViewMode] = React.useState<'kanban' | 'list'>('kanban');
  const [search, setSearch] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<'all' | TaskStatus>('all');
  const [priorityFilter, setPriorityFilter] = React.useState<'all' | TaskPriority>('all');
  const [dueFilter, setDueFilter] = React.useState<DueFilter>('all');
  const [collectionFilter, setCollectionFilter] = React.useState<string>('all');
  const [sourceFilter, setSourceFilter] = React.useState<string>('all');

  const [draggingTaskId, setDraggingTaskId] = React.useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = React.useState<TaskStatus | null>(null);
  const [deletingTask, setDeletingTask] = React.useState<Task | null>(null);
  const [deleting, setDeleting] = React.useState(false);

  const activeCollectionFilter = React.useMemo(() => {
    if (collectionFilter === 'all' || collectionFilter === 'standalone') {
      return collectionFilter;
    }
    return collections.some(c => c.id === collectionFilter) ? collectionFilter : 'all';
  }, [collectionFilter, collections]);

  const activeSourceFilter = React.useMemo(() => {
    if (sourceFilter === 'all') return 'all';
    return sources.some(s => s.id === sourceFilter) ? sourceFilter : 'all';
  }, [sourceFilter, sources]);

  const filteredTasks = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    const todayStart = startOfDay(new Date());
    const nextWeekEnd = endOfDay(addDays(new Date(), 7));

    return tasks.filter(task => {
      if (statusFilter !== 'all' && task.status !== statusFilter) return false;
      if (priorityFilter !== 'all' && task.priority !== priorityFilter) return false;

      if (activeCollectionFilter === 'standalone' && task.linkId !== null) {
        return false;
      }
      if (
        activeCollectionFilter !== 'all' &&
        activeCollectionFilter !== 'standalone' &&
        task.collectionId !== activeCollectionFilter
      ) {
        return false;
      }
      if (activeSourceFilter !== 'all' && task.linkSourceId !== activeSourceFilter) {
        return false;
      }

      if (dueFilter !== 'all') {
        if (dueFilter === 'no_due_date' && task.dueDate !== null) return false;
        if (dueFilter === 'overdue') {
          if (
            !task.dueDate ||
            task.status === 'done' ||
            !isBefore(new Date(task.dueDate), todayStart)
          ) {
            return false;
          }
        }
        if (dueFilter === 'due_soon') {
          if (!task.dueDate || task.status === 'done') return false;
          const d = new Date(task.dueDate);
          if (isBefore(d, todayStart) || isAfter(d, nextWeekEnd)) {
            return false;
          }
        }
      }

      if (q) {
        const haystack = [
          task.title,
          task.description ?? '',
          task.linkTitle ?? '',
          task.linkSourceName ?? '',
          task.collectionName ?? '',
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });
  }, [
    tasks,
    search,
    statusFilter,
    priorityFilter,
    dueFilter,
    activeCollectionFilter,
    activeSourceFilter,
  ]);

  const handleStatusChange = async (task: Task, nextStatus: TaskStatus) => {
    if (task.status === nextStatus) return;

    const nowIso = new Date().toISOString();
    setOverrides(prev => ({
      base: serverTasks,
      deletedIds: prev.base === serverTasks ? prev.deletedIds : [],
      patches: {
        ...(prev.base === serverTasks ? prev.patches : {}),
        [task.id]: {
          ...(prev.base === serverTasks ? prev.patches[task.id] : {}),
          status: nextStatus,
          completedAt: nextStatus === 'done' ? (task.completedAt ?? nowIso) : null,
        },
      },
    }));

    try {
      await updateTaskStatus(task.id, nextStatus);
      toast.success(`Moved to ${statusLabel(nextStatus)}`);
    } catch (error) {
      setOverrides({ base: serverTasks, patches: {}, deletedIds: [] });
      toast.error(error instanceof Error ? error.message : 'Failed to move task.');
    }
  };

  const handlePriorityChange = async (task: Task, nextPriority: TaskPriority) => {
    if (task.priority === nextPriority) return;
    setOverrides(prev => ({
      base: serverTasks,
      deletedIds: prev.base === serverTasks ? prev.deletedIds : [],
      patches: {
        ...(prev.base === serverTasks ? prev.patches : {}),
        [task.id]: {
          ...(prev.base === serverTasks ? prev.patches[task.id] : {}),
          priority: nextPriority,
        },
      },
    }));

    try {
      await updateTask({ id: task.id, priority: nextPriority });
      toast.success(`Priority set to ${nextPriority}`);
    } catch (error) {
      setOverrides({ base: serverTasks, patches: {}, deletedIds: [] });
      toast.error(error instanceof Error ? error.message : 'Failed to update priority.');
    }
  };

  const handleDeleteTask = async () => {
    if (!deletingTask) return;
    setDeleting(true);
    try {
      await deleteTask(deletingTask.id);
      setOverrides(prev => ({
        base: serverTasks,
        patches: prev.base === serverTasks ? prev.patches : {},
        deletedIds: [...(prev.base === serverTasks ? prev.deletedIds : []), deletingTask.id],
      }));
      toast.success('Task deleted');
      setDeletingTask(null);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to delete task.');
    } finally {
      setDeleting(false);
    }
  };

  const activeFilterCount =
    (statusFilter !== 'all' ? 1 : 0) +
    (priorityFilter !== 'all' ? 1 : 0) +
    (dueFilter !== 'all' ? 1 : 0) +
    (activeCollectionFilter !== 'all' ? 1 : 0) +
    (activeSourceFilter !== 'all' ? 1 : 0);

  const hasFilters = search.trim() !== '' || activeFilterCount > 0;

  const clearFilters = () => {
    setSearch('');
    setStatusFilter('all');
    setPriorityFilter('all');
    setDueFilter('all');
    setCollectionFilter('all');
    setSourceFilter('all');
  };

  const renderTaskMenu = (task: Task) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="h-7 w-7 shrink-0"
          aria-label={`Actions for ${task.title}`}
        >
          <Ellipsis className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>Move to</DropdownMenuLabel>
        {TASK_COLUMNS.filter(c => c.id !== task.status).map(col => (
          <DropdownMenuItem key={col.id} onSelect={() => handleStatusChange(task, col.id)}>
            <ArrowRight className="h-3.5 w-3.5" />
            {col.title}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuLabel>Priority</DropdownMenuLabel>
        {(['high', 'medium', 'low'] as TaskPriority[]).map(p => (
          <DropdownMenuItem
            key={p}
            onSelect={() => handlePriorityChange(task, p)}
            className="capitalize"
          >
            {p} {task.priority === p ? '✓' : ''}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => openEditTask(task)}>
          <SquarePen className="h-4 w-4" />
          Edit task
        </DropdownMenuItem>
        {task.linkId && (
          <DropdownMenuItem asChild>
            <Link href={`/library/${task.linkId}`}>
              <SourceTypeIcon sourceType={task.linkSourceType} className="h-4 w-4" />
              View source link
            </Link>
          </DropdownMenuItem>
        )}
        {task.linkUrl && (
          <DropdownMenuItem asChild>
            <a href={task.linkUrl} target="_blank" rel="noopener noreferrer">
              <ArrowUpRight className="h-4 w-4" />
              Open link
            </a>
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={() => setDeletingTask(task)}
          className="text-red-600 focus:text-red-600 dark:text-red-400"
        >
          <Trash2 className="h-4 w-4" />
          Delete task
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <div className="space-y-4">
      {/* Unified Single-Row Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search tasks, links, or collections..."
            className="h-9 pl-10 pr-9"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex h-9 items-center rounded-full border border-border bg-background p-0.5"
            role="group"
            aria-label="Task view mode"
          >
            <button
              type="button"
              onClick={() => setViewMode('kanban')}
              aria-label="Kanban view"
              title="Kanban view"
              className={cn(
                'inline-flex h-7.5 w-7.5 items-center justify-center rounded-full transition-colors cursor-pointer',
                viewMode === 'kanban'
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <Columns3 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="List view"
              title="List view"
              className={cn(
                'inline-flex h-7.5 w-7.5 items-center justify-center rounded-full transition-colors cursor-pointer',
                viewMode === 'list'
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <LayoutList className="h-3.5 w-3.5" />
            </button>
          </div>

          <Popover>
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant={activeFilterCount > 0 ? 'secondary' : 'outline'}
                className="group h-9"
              >
                <ListFilter className="h-3.5 w-3.5" />
                <span>Filters</span>
                {activeFilterCount > 0 && (
                  <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground tabular-nums">
                    {activeFilterCount}
                  </span>
                )}
                <ChevronDown className="h-3.5 w-3.5 text-muted-foreground transition-transform duration-200 group-data-[state=open]:rotate-180" />
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-[calc(100vw-2rem)] max-w-80 space-y-3.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold">Filter Tasks</span>
                {activeFilterCount > 0 && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="text-xs text-muted-foreground hover:text-foreground underline-offset-4 hover:underline cursor-pointer"
                  >
                    Reset all
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1.5">
                  <Label className="text-[11px] text-muted-foreground">Status</Label>
                  <Select
                    value={statusFilter}
                    onValueChange={v => setStatusFilter(v as 'all' | TaskStatus)}
                  >
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue placeholder="All statuses" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All statuses</SelectItem>
                      <SelectItem value="todo">Todo</SelectItem>
                      <SelectItem value="in_progress">In Progress</SelectItem>
                      <SelectItem value="done">Done</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-[11px] text-muted-foreground">Priority</Label>
                  <Select
                    value={priorityFilter}
                    onValueChange={v => setPriorityFilter(v as 'all' | TaskPriority)}
                  >
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue placeholder="All priorities" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All priorities</SelectItem>
                      <SelectItem value="high">High</SelectItem>
                      <SelectItem value="medium">Medium</SelectItem>
                      <SelectItem value="low">Low</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-[11px] text-muted-foreground">Due date</Label>
                <Select value={dueFilter} onValueChange={v => setDueFilter(v as DueFilter)}>
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue placeholder="All due dates" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All due dates</SelectItem>
                    <SelectItem value="overdue">Overdue</SelectItem>
                    <SelectItem value="due_soon">Due in next 7 days</SelectItem>
                    <SelectItem value="no_due_date">No due date</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-[11px] text-muted-foreground">Collection</Label>
                <Select value={activeCollectionFilter} onValueChange={setCollectionFilter}>
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue placeholder="All collections" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All collections</SelectItem>
                    <SelectItem value="standalone">Standalone tasks (no link)</SelectItem>
                    {collections.map(c => (
                      <SelectItem key={c.id} value={c.id}>
                        <span className="flex w-full min-w-0 items-center gap-2">
                          <CollectionIcon
                            name={c.icon}
                            className="h-3.5 w-3.5 shrink-0"
                            style={{ color: c.color }}
                          />
                          <span className="min-w-0 flex-1 truncate">{c.name}</span>
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {sources.length > 0 && (
                <div className="space-y-1.5">
                  <Label className="text-[11px] text-muted-foreground">Source</Label>
                  <Select value={activeSourceFilter} onValueChange={setSourceFilter}>
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue placeholder="All sources" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All sources</SelectItem>
                      {sources.map(src => (
                        <SelectItem key={src.id} value={src.id}>
                          <span className="flex w-full min-w-0 items-center gap-2">
                            <CollectionIcon
                              name={src.icon}
                              className="h-3.5 w-3.5 shrink-0"
                              style={{ color: src.color }}
                            />
                            <span className="min-w-0 flex-1 truncate">{src.name}</span>
                          </span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </PopoverContent>
          </Popover>

          <Button type="button" className="h-9" onClick={() => openCreateTask()}>
            <CircleFadingPlus className="h-4 w-4" />
            New Task
          </Button>
        </div>
      </div>

      {hasFilters && (
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span className="tabular-nums">
            Showing {filteredTasks.length} of {tasks.length} tasks
          </span>
          <button
            type="button"
            onClick={clearFilters}
            className="text-foreground underline-offset-4 hover:underline cursor-pointer"
          >
            Reset filters
          </button>
        </div>
      )}

      {/* Kanban View */}
      {viewMode === 'kanban' ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {TASK_COLUMNS.map(col => {
            const Icon = col.icon;
            const colTasks = filteredTasks.filter(t => t.status === col.id);
            const isDropTarget = dragOverCol === col.id;

            return (
              <section
                key={col.id}
                onDragOver={e => {
                  e.preventDefault();
                  setDragOverCol(col.id);
                }}
                onDragLeave={() => {
                  if (dragOverCol === col.id) setDragOverCol(null);
                }}
                onDrop={e => {
                  e.preventDefault();
                  setDragOverCol(null);
                  const id = e.dataTransfer.getData('text/plain') || draggingTaskId;
                  setDraggingTaskId(null);
                  if (!id) return;
                  const target = tasks.find(t => t.id === id);
                  if (target) {
                    void handleStatusChange(target, col.id);
                  }
                }}
                className={cn(
                  'flex flex-col rounded-xl border border-border bg-background p-3 transition-colors min-h-[220px]',
                  isDropTarget && 'border-primary bg-muted/30'
                )}
              >
                <div className="flex items-center justify-between px-1 pb-3">
                  <div className="flex items-center gap-2">
                    <Icon className={cn('h-4 w-4', col.accentClass)} />
                    <h2 className="text-sm font-semibold tracking-tight text-foreground">
                      {col.title}
                    </h2>
                    <span className="rounded-full bg-background px-2 py-0.5 text-[11px] font-medium text-muted-foreground border border-border tabular-nums">
                      {colTasks.length}
                    </span>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    className="h-7 w-7"
                    onClick={() => openCreateTask({ defaultStatus: col.id })}
                    aria-label={`Add task to ${col.title}`}
                    title={`Add task to ${col.title}`}
                  >
                    <CircleFadingPlus className="h-4 w-4" />
                  </Button>
                </div>

                <div className="space-y-2.5 flex-1">
                  {colTasks.length === 0 ? (
                    <div className="flex h-28 items-center justify-center rounded-lg border border-dashed border-border px-4 text-center text-xs text-muted-foreground">
                      No tasks in {col.title}
                    </div>
                  ) : (
                    colTasks.map(task => {
                      const overdue =
                        task.dueDate &&
                        task.status !== 'done' &&
                        isBefore(new Date(task.dueDate), startOfDay(new Date()));

                      return (
                        <div
                          key={task.id}
                          draggable
                          onDragStart={e => {
                            setDraggingTaskId(task.id);
                            e.dataTransfer.setData('text/plain', task.id);
                          }}
                          onDragEnd={() => {
                            setDraggingTaskId(null);
                            setDragOverCol(null);
                          }}
                          className={cn(
                            'rounded-xl border border-border bg-background p-3.5 shadow-2xs transition-opacity cursor-grab active:cursor-grabbing',
                            draggingTaskId === task.id && 'opacity-50'
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => openEditTask(task)}
                              className={cn(
                                'text-left text-sm font-medium leading-snug hover:opacity-75 cursor-pointer',
                                task.status === 'done' && 'line-through text-muted-foreground'
                              )}
                            >
                              {task.title}
                            </button>
                            {renderTaskMenu(task)}
                          </div>

                          {task.description && (
                            <p className="mt-1.5 line-clamp-2 text-xs text-muted-foreground">
                              {task.description}
                            </p>
                          )}

                          <div className="mt-3 flex flex-wrap items-center gap-1.5">
                            <Badge
                              variant={priorityBadgeVariant(task.priority)}
                              className="capitalize text-[11px]"
                            >
                              {task.priority}
                            </Badge>

                            {task.dueDate && (
                              <span
                                className={cn(
                                  'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] tabular-nums',
                                  overdue
                                    ? 'bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-300'
                                    : 'bg-muted text-muted-foreground'
                                )}
                              >
                                <CalendarDays className="h-3 w-3" />
                                {format(new Date(task.dueDate), 'MMM d')}
                              </span>
                            )}
                          </div>

                          {task.linkId && task.linkUrl && (
                            <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-border pt-2">
                              <Link
                                href={`/library/${task.linkId}`}
                                className="inline-flex items-center gap-1.5 text-[11px] font-medium text-foreground underline-offset-4 hover:underline truncate"
                              >
                                <SourceTypeIcon
                                  sourceType={task.linkSourceType}
                                  className="h-3 w-3 shrink-0"
                                />
                                <span className="truncate">
                                  {getLinkDisplayTitle(task.linkTitle, task.linkUrl)}
                                </span>
                              </Link>
                              {task.collectionName && (
                                <span className="shrink-0 text-[10px] text-muted-foreground">
                                  {task.collectionName}
                                </span>
                              )}
                            </div>
                          )}

                          {/* Accessible Mobile & Keyboard Status Switcher */}
                          <div className="mt-2.5 flex items-center gap-1 border-t border-border pt-2 lg:hidden">
                            {TASK_COLUMNS.map(targetCol => (
                              <button
                                key={targetCol.id}
                                type="button"
                                onClick={() => handleStatusChange(task, targetCol.id)}
                                className={cn(
                                  'flex-1 rounded-full py-1 text-[11px] font-medium transition-colors cursor-pointer',
                                  task.status === targetCol.id
                                    ? 'bg-primary text-primary-foreground'
                                    : 'bg-muted text-muted-foreground hover:text-foreground'
                                )}
                              >
                                {targetCol.title}
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        /* List View */
        <div className="space-y-3">
          {filteredTasks.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-background px-6 py-14 text-center">
              <ListChecks className="h-8 w-8 text-muted-foreground" />
              <h3 className="mt-3 text-sm font-semibold">No tasks found</h3>
              <p className="mt-1 max-w-sm text-xs text-muted-foreground">
                {tasks.length === 0
                  ? 'Create tasks directly or turn any saved link into action items.'
                  : 'Adjust your search or filters to see matching tasks.'}
              </p>
              <Button type="button" size="sm" className="mt-4" onClick={() => openCreateTask()}>
                <CircleFadingPlus className="h-4 w-4" />
                Create task
              </Button>
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden md:block overflow-hidden rounded-xl border border-border bg-background">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-border bg-background text-xs font-medium text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3">Task</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Priority</th>
                      <th className="px-4 py-3">Source Link</th>
                      <th className="px-4 py-3">Due</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredTasks.map(task => (
                      <tr key={task.id} className="hover:bg-muted/60">
                        <td className="px-4 py-3 max-w-xs">
                          <button
                            type="button"
                            onClick={() => openEditTask(task)}
                            className={cn(
                              'font-medium text-left hover:opacity-75 cursor-pointer',
                              task.status === 'done' && 'line-through text-muted-foreground'
                            )}
                          >
                            {task.title}
                          </button>
                          {task.description && (
                            <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
                              {task.description}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <Select
                            value={task.status}
                            onValueChange={v => handleStatusChange(task, v as TaskStatus)}
                          >
                            <SelectTrigger className="h-8 w-[132px] text-xs">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="todo">Todo</SelectItem>
                              <SelectItem value="in_progress">In Progress</SelectItem>
                              <SelectItem value="done">Done</SelectItem>
                            </SelectContent>
                          </Select>
                        </td>
                        <td className="px-4 py-3">
                          <Badge
                            variant={priorityBadgeVariant(task.priority)}
                            className="capitalize"
                          >
                            {task.priority}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 max-w-[220px]">
                          {task.linkId && task.linkUrl ? (
                            <Link
                              href={`/library/${task.linkId}`}
                              className="inline-flex items-center gap-1.5 text-xs text-foreground underline-offset-4 hover:underline truncate max-w-full"
                            >
                              <SourceTypeIcon
                                sourceType={task.linkSourceType}
                                className="h-3.5 w-3.5 shrink-0"
                              />
                              <span className="truncate">
                                {getLinkDisplayTitle(task.linkTitle, task.linkUrl)}
                              </span>
                            </Link>
                          ) : (
                            <span className="text-xs text-muted-foreground">Standalone</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                          {task.dueDate ? format(new Date(task.dueDate), 'MMM d, yyyy') : '—'}
                        </td>
                        <td className="px-4 py-3 text-right">{renderTaskMenu(task)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Compact List Cards */}
              <div className="space-y-2.5 md:hidden">
                {filteredTasks.map(task => (
                  <div
                    key={task.id}
                    className="rounded-xl border border-border bg-card p-3.5 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => openEditTask(task)}
                        className={cn(
                          'text-left text-sm font-medium',
                          task.status === 'done' && 'line-through text-muted-foreground'
                        )}
                      >
                        {task.title}
                      </button>
                      {renderTaskMenu(task)}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="outline" className="text-[11px]">
                        {statusLabel(task.status)}
                      </Badge>
                      <Badge
                        variant={priorityBadgeVariant(task.priority)}
                        className="capitalize text-[11px]"
                      >
                        {task.priority}
                      </Badge>
                      {task.dueDate && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground tabular-nums">
                          <CalendarDays className="h-3 w-3" />
                          {format(new Date(task.dueDate), 'MMM d')}
                        </span>
                      )}
                    </div>

                    {task.linkId && task.linkUrl && (
                      <Link
                        href={`/library/${task.linkId}`}
                        className="inline-flex items-center gap-1.5 text-xs text-foreground underline-offset-4 hover:underline"
                      >
                        <SourceTypeIcon sourceType={task.linkSourceType} className="h-3.5 w-3.5" />
                        <span className="truncate">
                          {getLinkDisplayTitle(task.linkTitle, task.linkUrl)}
                        </span>
                      </Link>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      <Dialog open={Boolean(deletingTask)} onOpenChange={open => !open && setDeletingTask(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete task?</DialogTitle>
            <DialogDescription>
              Delete &ldquo;{deletingTask?.title}&rdquo; permanently?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDeletingTask(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleDeleteTask}
              disabled={deleting}
            >
              {deleting ? 'Deleting...' : 'Delete'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
