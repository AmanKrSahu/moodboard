'use client';

import * as React from 'react';
import Link from 'next/link';
import { isBefore, isAfter, addDays, startOfDay, endOfDay } from 'date-fns';
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  ChevronDown,
  CircleFadingPlus,
  Columns3,
  Ellipsis,
  FolderBookmark,
  LayoutList,
  ListChecks,
  ListFilter,
  Search,
  SquarePen,
  Trash2,
  X,
} from 'lucide-react';
import { getLinkDisplayTitle } from '@/lib/utils/source';
import {
  compareTasksByPriorityAndDueDate,
  formatDateRange,
  getTaskLinks,
  getTaskProjects,
  taskBelongsToProject,
} from '@/lib/utils/task';
import { isAutoTaskStatus } from '@/lib/utils/status';
import { SourceTypeIcon } from '@/components/links/link-thumbnail';
import { DEFAULT_PROJECT_NAME, PROJECT_STATUSES } from '@/constants/projects.constant';
import { TASK_COLUMNS } from '@/constants/tasks.constant';
import { useCollectionsQuery, useProjectsQuery, useTasksQuery } from '@/hooks/api/use-vault';
import {
  DeleteTaskDialog,
  taskStatusLabel,
  useOptimisticTaskList,
} from '@/components/tasks/task-board-helpers';
import { useVaultActions } from '@/components/vault/vault-action-context';
import { useTasksFilterStore, type TaskDueFilter } from '@/stores/tasks-filter-store';
import { useUIStore } from '@/stores/ui-store';
import type { Collection, Project, ProjectStatus, Task, TaskPriority, TaskStatus } from '@/types';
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
import { MultiSelect, type MultiSelectOption } from '@/components/ui/multi-select';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

type DueFilter = TaskDueFilter;

function priorityBadgeVariant(priority: TaskPriority): 'destructive' | 'warning' | 'secondary' {
  if (priority === 'high') return 'destructive';
  if (priority === 'medium') return 'warning';
  return 'secondary';
}

function projectStatusLabel(status: ProjectStatus): string {
  return PROJECT_STATUSES.find(s => s.id === status)?.label ?? 'Active';
}

function projectStatusBadgeVariant(
  status: ProjectStatus
): 'destructive' | 'secondary' | 'warning' | 'success' {
  if (status === 'completed') return 'success';
  if (status === 'at_risk') return 'destructive';
  if (status === 'on_hold') return 'warning';
  return 'secondary';
}

export const MAX_TASKS_PER_STATUS_PREVIEW = 4;

export function TasksBoard({
  initialTasks,
  collections: initialCollections,
  initialProjects = [],
  fixedStatus,
  maxItemsPerStatus,
}: {
  initialTasks: Task[];
  collections: Collection[];
  initialProjects?: Project[];
  fixedStatus?: TaskStatus;
  maxItemsPerStatus?: number;
}) {
  const effectiveLimit = fixedStatus
    ? undefined
    : (maxItemsPerStatus ?? MAX_TASKS_PER_STATUS_PREVIEW);
  const { openCreateTask, openEditTask, sources } = useVaultActions();
  const { data: tasksResponse } = useTasksQuery(initialTasks);
  const { data: collectionsResponse } = useCollectionsQuery(initialCollections);
  const { data: projectsResponse } = useProjectsQuery(initialProjects);
  const collections = React.useMemo(
    () => collectionsResponse?.data ?? initialCollections,
    [collectionsResponse?.data, initialCollections]
  );
  const projects = React.useMemo(
    () => projectsResponse?.data ?? initialProjects,
    [projectsResponse?.data, initialProjects]
  );
  const serverTasks = React.useMemo(
    () => tasksResponse?.data ?? initialTasks,
    [tasksResponse?.data, initialTasks]
  );

  const {
    tasks,
    deletingTask,
    setDeletingTask,
    deleting,
    handleStatusChange,
    handlePriorityChange,
    handleDeleteTask,
  } = useOptimisticTaskList(serverTasks);

  const viewMode = useUIStore(s => s.taskViewMode);
  const setViewMode = useUIStore(s => s.setTaskViewMode);
  const search = useTasksFilterStore(s => s.search);
  const setSearch = useTasksFilterStore(s => s.setSearch);
  const projectFilters = useTasksFilterStore(s => s.projectFilters);
  const setProjectFilters = useTasksFilterStore(s => s.setProjectFilters);
  const statusFilters = useTasksFilterStore(s => s.statusFilters);
  const setStatusFilters = useTasksFilterStore(s => s.setStatusFilters);
  const priorityFilters = useTasksFilterStore(s => s.priorityFilters);
  const setPriorityFilters = useTasksFilterStore(s => s.setPriorityFilters);
  const dueFilters = useTasksFilterStore(s => s.dueFilters);
  const setDueFilters = useTasksFilterStore(s => s.setDueFilters);
  const collectionFilters = useTasksFilterStore(s => s.collectionFilters);
  const setCollectionFilters = useTasksFilterStore(s => s.setCollectionFilters);
  const sourceFilters = useTasksFilterStore(s => s.sourceFilters);
  const setSourceFilters = useTasksFilterStore(s => s.setSourceFilters);
  const clearFilters = useTasksFilterStore(s => s.clearFilters);

  const [draggingTaskId, setDraggingTaskId] = React.useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = React.useState<TaskStatus | null>(null);

  const activeProjectFilters = React.useMemo(
    () => projectFilters.filter(id => projects.some(p => p.id === id)),
    [projectFilters, projects]
  );

  const selectedProjects = React.useMemo(
    () => projects.filter(p => activeProjectFilters.includes(p.id)),
    [activeProjectFilters, projects]
  );

  const selectedProject = selectedProjects.length === 1 ? selectedProjects[0] : null;

  const selectedProjectStats = React.useMemo(() => {
    if (!selectedProject) return null;
    const projectTasks = tasks.filter(t => taskBelongsToProject(t, selectedProject));
    const todayStart = startOfDay(new Date());
    let done = 0;
    let overdue = 0;
    for (const task of projectTasks) {
      if (task.status === 'done') done++;
      else if (task.dueDate && isBefore(new Date(task.dueDate), todayStart)) overdue++;
    }
    const total = projectTasks.length;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    return { total, done, overdue, pct };
  }, [selectedProject, tasks]);

  const activeCollectionFilters = React.useMemo(
    () => collectionFilters.filter(id => id === 'standalone' || collections.some(c => c.id === id)),
    [collectionFilters, collections]
  );

  const activeSourceFilters = React.useMemo(
    () => sourceFilters.filter(id => sources.some(s => s.id === id)),
    [sourceFilters, sources]
  );

  const projectOptions = React.useMemo<MultiSelectOption[]>(
    () =>
      projects.map(project => ({
        value: project.id,
        label: project.name,
        color: project.color,
        icon: (
          <CollectionIcon
            name={project.icon || (project.isDefault ? 'Inbox' : 'FolderBookmark')}
            className="h-3.5 w-3.5"
            style={{ color: project.color }}
          />
        ),
      })),
    [projects]
  );

  const statusOptions = React.useMemo<MultiSelectOption[]>(
    () => TASK_COLUMNS.map(col => ({ value: col.id, label: col.title })),
    []
  );

  const priorityOptions = React.useMemo<MultiSelectOption[]>(
    () => [
      { value: 'high', label: 'High' },
      { value: 'medium', label: 'Medium' },
      { value: 'low', label: 'Low' },
    ],
    []
  );

  const dueOptions = React.useMemo<MultiSelectOption[]>(
    () => [
      { value: 'overdue', label: 'Overdue' },
      { value: 'due_soon', label: 'Due in next 7 days' },
      { value: 'no_due_date', label: 'No due date' },
    ],
    []
  );

  const collectionOptions = React.useMemo<MultiSelectOption[]>(
    () => [
      { value: 'standalone', label: 'Standalone tasks (no link)' },
      ...collections.map(c => ({
        value: c.id,
        label: c.name,
        color: c.color,
        icon: <CollectionIcon name={c.icon} className="h-3.5 w-3.5" style={{ color: c.color }} />,
      })),
    ],
    [collections]
  );

  const sourceOptions = React.useMemo<MultiSelectOption[]>(
    () =>
      sources.map(src => ({
        value: src.id,
        label: src.name,
        color: src.color,
        icon: (
          <CollectionIcon name={src.icon} className="h-3.5 w-3.5" style={{ color: src.color }} />
        ),
      })),
    [sources]
  );

  const filteredTasks = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    const todayStart = startOfDay(new Date());
    const nextWeekEnd = endOfDay(addDays(new Date(), 7));

    return tasks
      .filter(task => {
        if (selectedProjects.length > 0) {
          const matchesSelectedProject = selectedProjects.some(project =>
            taskBelongsToProject(task, project)
          );
          if (!matchesSelectedProject) return false;
        }

        if (fixedStatus) {
          if (task.status !== fixedStatus) return false;
        } else if (statusFilters.length > 0 && !statusFilters.includes(task.status)) {
          return false;
        }
        if (priorityFilters.length > 0 && !priorityFilters.includes(task.priority)) return false;

        const taskLinks = getTaskLinks(task);

        if (activeCollectionFilters.length > 0) {
          const taskColIds =
            task.collections && task.collections.length > 0
              ? task.collections.map(c => c.id)
              : task.collectionId
                ? [task.collectionId]
                : [];
          const matchesCollection = activeCollectionFilters.some(filterId => {
            if (filterId === 'standalone') return taskLinks.length === 0;
            return taskColIds.includes(filterId);
          });
          if (!matchesCollection) return false;
        }

        if (
          activeSourceFilters.length > 0 &&
          !taskLinks.some(link => link.sourceId && activeSourceFilters.includes(link.sourceId))
        ) {
          return false;
        }

        if (dueFilters.length > 0) {
          const matchesDue = dueFilters.some(due => {
            if (due === 'no_due_date') return task.dueDate === null;
            if (!task.dueDate || task.status === 'done') return false;
            const d = new Date(task.dueDate);
            if (due === 'overdue') return isBefore(d, todayStart);
            if (due === 'due_soon') return !isBefore(d, todayStart) && !isAfter(d, nextWeekEnd);
            return false;
          });
          if (!matchesDue) return false;
        }

        if (q) {
          const taskProjects = getTaskProjects(task);
          const haystack = [
            task.title,
            task.description ?? '',
            ...(taskProjects.length > 0
              ? taskProjects.map(p => p.name)
              : [task.projectName ?? DEFAULT_PROJECT_NAME]),
            ...taskLinks.flatMap(link => [link.title ?? '', link.url, link.sourceName ?? '']),
            task.collectionName ?? '',
            ...(task.collections?.map(c => c.name) ?? []),
          ]
            .join(' ')
            .toLowerCase();
          if (!haystack.includes(q)) return false;
        }

        return true;
      })
      .sort(compareTasksByPriorityAndDueDate);
  }, [
    tasks,
    selectedProjects,
    search,
    fixedStatus,
    statusFilters,
    priorityFilters,
    dueFilters,
    activeCollectionFilters,
    activeSourceFilters,
  ]);

  const statusTotals = React.useMemo(() => {
    const counts: Record<TaskStatus, number> = {
      not_started: 0,
      todo: 0,
      in_progress: 0,
      at_risk: 0,
      done: 0,
    };
    for (const task of filteredTasks) {
      counts[task.status] = (counts[task.status] ?? 0) + 1;
    }
    return counts;
  }, [filteredTasks]);

  const visibleListTasks = React.useMemo(() => {
    if (!effectiveLimit) return filteredTasks;
    const seenPerStatus: Partial<Record<TaskStatus, number>> = {};
    return filteredTasks.filter(task => {
      const count = seenPerStatus[task.status] ?? 0;
      if (count >= effectiveLimit) return false;
      seenPerStatus[task.status] = count + 1;
      return true;
    });
  }, [filteredTasks, effectiveLimit]);

  const overflowedStatuses = React.useMemo(() => {
    if (!effectiveLimit) return [];
    return TASK_COLUMNS.filter(col => statusTotals[col.id] > effectiveLimit).map(col => ({
      ...col,
      total: statusTotals[col.id],
      hidden: statusTotals[col.id] - effectiveLimit,
    }));
  }, [statusTotals, effectiveLimit]);

  const popoverFilterCount =
    activeProjectFilters.length +
    (fixedStatus ? 0 : statusFilters.length) +
    priorityFilters.length +
    dueFilters.length +
    activeCollectionFilters.length +
    activeSourceFilters.length;

  const hasFilters = search.trim() !== '' || popoverFilterCount > 0;

  const resolveTaskProjectId = (projectId: string | null | undefined): string | null => {
    if (projectId && projects.some(p => p.id === projectId)) return projectId;
    return (
      projects.find(p => p.isDefault || p.name.toLowerCase() === DEFAULT_PROJECT_NAME.toLowerCase())
        ?.id ?? null
    );
  };

  const selectSingleProjectFilter = (projectId: string | null | undefined) => {
    const resolved = resolveTaskProjectId(projectId);
    setProjectFilters(resolved ? [resolved] : []);
  };

  const renderTaskMenu = (task: Task) => {
    const taskLinks = getTaskLinks(task);
    const primaryLink = taskLinks[0] ?? null;

    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="h-7 w-7 shrink-0 text-muted-foreground hover:text-foreground"
            aria-label={`Actions for ${task.title}`}
          >
            <Ellipsis className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuLabel>Move to</DropdownMenuLabel>
          {TASK_COLUMNS.filter(c => c.id !== task.status).map(col => (
            <DropdownMenuItem
              key={col.id}
              disabled={isAutoTaskStatus(col.id)}
              onSelect={() => handleStatusChange(task, col.id)}
            >
              <ArrowRight className="h-3.5 w-3.5" />
              <span className="flex-1">{col.title}</span>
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
          {task.projectId && (
            <DropdownMenuItem asChild>
              <Link href={`/projects/${task.projectId}`}>
                <FolderBookmark className="h-4 w-4" />
                Open project
              </Link>
            </DropdownMenuItem>
          )}
          {taskLinks.length === 1 && primaryLink && (
            <>
              <DropdownMenuItem asChild>
                <Link href={`/library/${primaryLink.id}`}>
                  <SourceTypeIcon sourceType={primaryLink.sourceType} className="h-4 w-4" />
                  View source link
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <a href={primaryLink.url} target="_blank" rel="noopener noreferrer">
                  <ArrowUpRight className="h-4 w-4" />
                  Open link
                </a>
              </DropdownMenuItem>
            </>
          )}
          {taskLinks.length > 1 && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuLabel>Source links ({taskLinks.length})</DropdownMenuLabel>
              {taskLinks.map(item => (
                <DropdownMenuItem key={item.id} asChild>
                  <Link href={`/library/${item.id}`}>
                    <SourceTypeIcon sourceType={item.sourceType} className="h-4 w-4 shrink-0" />
                    <span className="truncate">{getLinkDisplayTitle(item.title, item.url)}</span>
                  </Link>
                </DropdownMenuItem>
              ))}
            </>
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
  };

  const defaultCreateProjectId = selectedProject ? selectedProject.id : null;

  return (
    <div className="space-y-4">
      {/* Unified Single-Row Toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 lg:max-w-sm">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search tasks, links, or collections..."
            className="h-9 bg-card pl-10 pr-9"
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

        <div className="flex w-full flex-wrap items-center gap-2 lg:w-auto lg:flex-nowrap">
          <Popover>
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant={popoverFilterCount > 0 ? 'secondary' : 'outline'}
                className="group h-9 bg-card"
              >
                <ListFilter className="h-3.5 w-3.5" />
                <span>Filters</span>
                {popoverFilterCount > 0 && (
                  <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground tabular-nums">
                    {popoverFilterCount}
                  </span>
                )}
                <ChevronDown className="h-3.5 w-3.5 text-muted-foreground transition-transform duration-200 group-data-[state=open]:rotate-180" />
              </Button>
            </PopoverTrigger>
            <PopoverContent
              align="end"
              className="max-h-[min(78dvh,34rem)] w-[calc(100vw-2rem)] max-w-80 space-y-3.5 overflow-y-auto"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold">Filter Tasks</span>
                {hasFilters && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="text-xs text-muted-foreground hover:text-foreground underline-offset-4 hover:underline cursor-pointer"
                  >
                    Reset all
                  </button>
                )}
              </div>

              {projects.length > 0 && (
                <div className="space-y-1.5">
                  <Label className="text-[11px] text-muted-foreground">Project</Label>
                  <MultiSelect
                    options={projectOptions}
                    value={activeProjectFilters}
                    onChange={setProjectFilters}
                    placeholder="All projects"
                    summaryFormat="dots-count"
                    searchable
                    searchPlaceholder="Filter projects..."
                  />
                </div>
              )}

              <div
                className={cn(
                  'grid items-start gap-2.5',
                  fixedStatus ? 'grid-cols-1' : 'grid-cols-2'
                )}
              >
                {!fixedStatus && (
                  <div className="space-y-1.5">
                    <Label className="text-[11px] text-muted-foreground">Status</Label>
                    <MultiSelect
                      options={statusOptions}
                      value={statusFilters}
                      onChange={vals => setStatusFilters(vals as TaskStatus[])}
                      placeholder="All statuses"
                    />
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label className="text-[11px] text-muted-foreground">Priority</Label>
                  <MultiSelect
                    options={priorityOptions}
                    value={priorityFilters}
                    onChange={vals => setPriorityFilters(vals as TaskPriority[])}
                    placeholder="All priorities"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-[11px] text-muted-foreground">Due date</Label>
                <MultiSelect
                  options={dueOptions}
                  value={dueFilters}
                  onChange={vals => setDueFilters(vals as DueFilter[])}
                  placeholder="All due dates"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-[11px] text-muted-foreground">Collection</Label>
                <MultiSelect
                  options={collectionOptions}
                  value={activeCollectionFilters}
                  onChange={setCollectionFilters}
                  placeholder="All collections"
                  summaryFormat="dots-count"
                />
              </div>

              {sources.length > 0 && (
                <div className="space-y-1.5">
                  <Label className="text-[11px] text-muted-foreground">Source</Label>
                  <MultiSelect
                    options={sourceOptions}
                    value={activeSourceFilters}
                    onChange={setSourceFilters}
                    placeholder="All sources"
                    summaryFormat="dots-count"
                  />
                </div>
              )}
            </PopoverContent>
          </Popover>

          <div
            className="inline-flex h-9 items-center rounded-full border border-border bg-card p-0.5"
            role="group"
            aria-label="Task layout"
          >
            <button
              type="button"
              onClick={() => setViewMode('kanban')}
              aria-label="Kanban view"
              aria-pressed={viewMode === 'kanban'}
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
              aria-pressed={viewMode === 'list'}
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

          <Button
            type="button"
            className="ml-auto h-9 lg:ml-0"
            onClick={() =>
              openCreateTask({
                defaultProjectId: defaultCreateProjectId,
                ...(fixedStatus && !isAutoTaskStatus(fixedStatus)
                  ? { defaultStatus: fixedStatus }
                  : {}),
              })
            }
          >
            <CircleFadingPlus className="h-4 w-4" />
            New Task
          </Button>
        </div>
      </div>

      {/* Selected Project Context Strip */}
      {selectedProject && selectedProjectStats && (
        <div className="flex flex-col gap-3 rounded-xl border border-border bg-card px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <span
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border bg-background"
              style={{ borderColor: selectedProject.color }}
            >
              <CollectionIcon
                name={
                  selectedProject.icon || (selectedProject.isDefault ? 'Inbox' : 'FolderBookmark')
                }
                className="h-4 w-4"
                style={{ color: selectedProject.color }}
              />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="truncate text-sm font-semibold text-foreground">
                  {selectedProject.name}
                </p>
                <Badge
                  variant={projectStatusBadgeVariant(selectedProject.status)}
                  className="text-[10px]"
                >
                  {projectStatusLabel(selectedProject.status)}
                </Badge>
                {selectedProjectStats.overdue > 0 && (
                  <Badge variant="destructive" className="text-[10px] tabular-nums">
                    {selectedProjectStats.overdue} overdue
                  </Badge>
                )}
              </div>
              {selectedProject.description && (
                <p className="truncate text-xs text-muted-foreground">
                  {selectedProject.description}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 sm:shrink-0">
            <div className="flex items-center gap-2.5 text-xs tabular-nums">
              <div className="h-1.5 w-20 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${selectedProjectStats.pct}%`,
                    backgroundColor: selectedProject.color,
                  }}
                />
              </div>
              <span className="text-muted-foreground">
                {selectedProjectStats.done}/{selectedProjectStats.total} done (
                {selectedProjectStats.pct}%)
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <Link
                href={`/projects/${selectedProject.id}`}
                className="inline-flex items-center gap-1 text-xs font-medium text-foreground underline-offset-4 hover:underline"
              >
                Open project
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => setProjectFilters([])}
                aria-label="Clear project filter"
                className="h-7 w-7 text-muted-foreground hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </div>
      )}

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

      {/* Kanban / Grid View */}
      {viewMode === 'kanban' ? (
        <div
          className={cn(
            'grid grid-cols-1 gap-3.5',
            !fixedStatus && 'sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5'
          )}
        >
          {(fixedStatus ? TASK_COLUMNS.filter(c => c.id === fixedStatus) : TASK_COLUMNS).map(
            col => {
              const Icon = col.icon;
              const colTasks = filteredTasks.filter(t => t.status === col.id);
              const visibleColTasks = effectiveLimit ? colTasks.slice(0, effectiveLimit) : colTasks;
              const hiddenCount = Math.max(0, colTasks.length - visibleColTasks.length);
              const isAutoCol = isAutoTaskStatus(col.id);
              const isDropTarget = dragOverCol === col.id && !isAutoCol;

              return (
                <section
                  key={col.id}
                  onDragOver={e => {
                    if (isAutoCol || fixedStatus) return;
                    e.preventDefault();
                    setDragOverCol(col.id);
                  }}
                  onDragLeave={() => {
                    if (dragOverCol === col.id) setDragOverCol(null);
                  }}
                  onDrop={e => {
                    if (fixedStatus) return;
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
                    'flex min-h-60 flex-col rounded-2xl border border-border/80 bg-muted/35 p-3 transition-colors dark:bg-muted/20',
                    isDropTarget && 'border-primary/60 bg-muted/65'
                  )}
                >
                  <div className="flex items-center justify-between gap-2 px-1 pb-3">
                    <div className="flex min-w-0 items-center gap-2">
                      <Icon className={cn('h-4 w-4 shrink-0', col.accentClass)} />
                      {fixedStatus ? (
                        <h2 className="truncate text-sm font-semibold tracking-tight text-foreground">
                          {col.title}
                        </h2>
                      ) : (
                        <Link
                          href={`/tasks/status/${col.id}`}
                          className="truncate text-sm font-semibold tracking-tight text-foreground underline-offset-4 hover:underline"
                        >
                          <h2>{col.title}</h2>
                        </Link>
                      )}
                      <span className="shrink-0 rounded-full border border-border bg-card px-2 py-0.5 text-[11px] font-medium text-muted-foreground tabular-nums">
                        {colTasks.length}
                      </span>
                    </div>
                    {isAutoCol ? (
                      <span className="shrink-0 rounded-full border border-border/70 bg-background px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                        Auto
                      </span>
                    ) : (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        className="h-7 w-7 shrink-0 text-muted-foreground hover:text-foreground"
                        onClick={() =>
                          openCreateTask({
                            defaultStatus: col.id,
                            defaultProjectId: defaultCreateProjectId,
                          })
                        }
                        aria-label={`Add task to ${col.title}`}
                        title={`Add task to ${col.title}`}
                      >
                        <CircleFadingPlus className="h-4 w-4" />
                      </Button>
                    )}
                  </div>

                  <div
                    className={cn(
                      'flex-1',
                      fixedStatus
                        ? 'grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3'
                        : 'space-y-2.5'
                    )}
                  >
                    {colTasks.length === 0 ? (
                      <div
                        className={cn(
                          'flex h-28 items-center justify-center rounded-xl border border-dashed border-border bg-background/60 px-4 text-center text-xs text-muted-foreground',
                          fixedStatus && 'sm:col-span-2 lg:col-span-3'
                        )}
                      >
                        No tasks in {col.title}
                      </div>
                    ) : (
                      visibleColTasks.map(task => {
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
                              'rounded-xl border border-border bg-card p-3.5 shadow-2xs transition-all hover:border-foreground/20 cursor-grab active:cursor-grabbing',
                              draggingTaskId === task.id && 'opacity-50'
                            )}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => openEditTask(task)}
                                className={cn(
                                  'text-left text-sm font-medium leading-snug text-foreground hover:opacity-75 cursor-pointer',
                                  task.status === 'done' && 'line-through text-muted-foreground'
                                )}
                              >
                                {task.title}
                              </button>
                              {renderTaskMenu(task)}
                            </div>

                            {task.description && (
                              <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                                {task.description}
                              </p>
                            )}

                            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                              <div className="flex min-w-0 flex-wrap items-center gap-2">
                                <Badge
                                  variant={priorityBadgeVariant(task.priority)}
                                  className="px-2 py-0 text-[10px] capitalize"
                                >
                                  {task.priority}
                                </Badge>

                                {(() => {
                                  const taskProjects = getTaskProjects(task);
                                  const primaryProject = taskProjects[0];
                                  const extraProjectCount = Math.max(0, taskProjects.length - 1);
                                  if (!primaryProject && projects.length === 0) return null;
                                  return (
                                    <button
                                      type="button"
                                      onClick={() => selectSingleProjectFilter(primaryProject?.id)}
                                      title={
                                        taskProjects.length > 0
                                          ? `Filter by ${taskProjects.map(p => p.name).join(', ')}`
                                          : `Filter by ${DEFAULT_PROJECT_NAME}`
                                      }
                                      className="inline-flex max-w-36 items-center gap-1.5 text-[11px] font-medium text-muted-foreground hover:text-foreground cursor-pointer"
                                    >
                                      <span
                                        className="h-2 w-2 shrink-0 rounded-full"
                                        style={{
                                          backgroundColor: primaryProject?.color ?? '#64748B',
                                        }}
                                      />
                                      <span className="truncate">
                                        {primaryProject?.name ?? DEFAULT_PROJECT_NAME}
                                      </span>
                                      {extraProjectCount > 0 && (
                                        <span className="shrink-0 text-[10px] font-medium text-muted-foreground tabular-nums">
                                          +{extraProjectCount}
                                        </span>
                                      )}
                                    </button>
                                  );
                                })()}
                              </div>

                              {(() => {
                                const label = formatDateRange(task.startDate, task.dueDate);
                                if (!label) return null;
                                return (
                                  <span
                                    className={cn(
                                      'inline-flex shrink-0 items-center gap-1 text-[11px] tabular-nums',
                                      overdue
                                        ? 'font-medium text-destructive'
                                        : 'text-muted-foreground'
                                    )}
                                  >
                                    <CalendarDays className="h-3 w-3" />
                                    {label}
                                  </span>
                                );
                              })()}
                            </div>

                            {(() => {
                              const taskLinks = getTaskLinks(task);
                              const primaryLink = taskLinks[0];
                              if (!primaryLink) return null;
                              const extraCount = taskLinks.length - 1;
                              const allTitles = taskLinks
                                .map(l => getLinkDisplayTitle(l.title, l.url))
                                .join(', ');
                              return (
                                <div className="mt-2.5 flex min-w-0 items-center justify-between gap-2 border-t border-border/60 pt-2">
                                  <Link
                                    href={`/library/${primaryLink.id}`}
                                    title={allTitles}
                                    className="flex min-w-0 flex-1 items-center gap-1.5 text-[11px] font-medium text-foreground underline-offset-4 hover:underline"
                                  >
                                    <SourceTypeIcon
                                      sourceType={primaryLink.sourceType}
                                      className="h-3 w-3 shrink-0"
                                    />
                                    <span className="min-w-0 flex-1 truncate">
                                      {getLinkDisplayTitle(primaryLink.title, primaryLink.url)}
                                    </span>
                                    {extraCount > 0 && (
                                      <span className="shrink-0 rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground tabular-nums">
                                        +{extraCount}
                                      </span>
                                    )}
                                  </Link>
                                  {task.collectionName && (
                                    <span
                                      title={
                                        task.collections && task.collections.length > 0
                                          ? task.collections.map(c => c.name).join(', ')
                                          : task.collectionName
                                      }
                                      className="shrink-0 text-[10px] text-muted-foreground"
                                    >
                                      {task.collectionName}
                                      {task.collections && task.collections.length > 1
                                        ? ` +${task.collections.length - 1}`
                                        : ''}
                                    </span>
                                  )}
                                </div>
                              );
                            })()}

                            {/* Accessible Mobile & Keyboard Status Switcher */}
                            <div className="mt-2.5 flex flex-wrap items-center gap-1 border-t border-border/60 pt-2 lg:hidden">
                              {TASK_COLUMNS.map(targetCol => {
                                const disabled = isAutoTaskStatus(targetCol.id);
                                return (
                                  <button
                                    key={targetCol.id}
                                    type="button"
                                    disabled={disabled}
                                    onClick={() => handleStatusChange(task, targetCol.id)}
                                    className={cn(
                                      'min-w-fit flex-1 rounded-full px-2 py-1 text-[11px] font-medium transition-colors',
                                      disabled
                                        ? task.status === targetCol.id
                                          ? 'cursor-not-allowed bg-primary/80 text-primary-foreground opacity-85'
                                          : 'cursor-not-allowed bg-muted/60 text-muted-foreground/60'
                                        : 'cursor-pointer',
                                      !disabled &&
                                        (task.status === targetCol.id
                                          ? 'bg-primary text-primary-foreground'
                                          : 'bg-muted text-muted-foreground hover:text-foreground')
                                    )}
                                  >
                                    {targetCol.title}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {!fixedStatus && hiddenCount > 0 && (
                    <Link
                      href={`/tasks/status/${col.id}`}
                      className="mt-2.5 flex items-center justify-between rounded-xl border border-border/70 bg-card/80 px-3 py-2 text-xs font-medium text-muted-foreground transition-colors hover:border-foreground/25 hover:text-foreground"
                    >
                      <span>
                        View all {colTasks.length} {col.title}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                    </Link>
                  )}
                </section>
              );
            }
          )}
        </div>
      ) : (
        /* List View */
        <div className="space-y-3">
          {!fixedStatus && (
            <nav aria-label="Task status pages" className="flex flex-wrap items-center gap-1.5">
              {TASK_COLUMNS.map(col => {
                const Icon = col.icon;
                const count = statusTotals[col.id];
                return (
                  <Link
                    key={col.id}
                    href={`/tasks/status/${col.id}`}
                    className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-xs font-medium text-muted-foreground transition-colors hover:border-foreground/25 hover:text-foreground"
                  >
                    <Icon className={cn('h-3.5 w-3.5 shrink-0', col.accentClass)} />
                    <span>{col.title}</span>
                    <span className="tabular-nums text-foreground">{count}</span>
                  </Link>
                );
              })}
            </nav>
          )}

          {filteredTasks.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card px-6 py-14 text-center">
              <ListChecks className="h-8 w-8 text-muted-foreground" />
              <h3 className="mt-3 text-sm font-semibold">No tasks found</h3>
              <p className="mt-1 max-w-sm text-xs text-muted-foreground">
                {tasks.length === 0
                  ? 'Create tasks directly or turn any saved link into action items.'
                  : 'Adjust your search or filters to see matching tasks.'}
              </p>
              <Button
                type="button"
                size="sm"
                className="mt-4"
                onClick={() => openCreateTask({ defaultProjectId: defaultCreateProjectId })}
              >
                <CircleFadingPlus className="h-4 w-4" />
                Create task
              </Button>
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden overflow-hidden rounded-xl border border-border bg-card md:block">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-border bg-muted/35 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3">Task</th>
                      <th className="px-4 py-3">Project</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Priority</th>
                      <th className="px-4 py-3">Source Link</th>
                      <th className="px-4 py-3">Dates</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {visibleListTasks.map(task => {
                      const overdue =
                        task.dueDate &&
                        task.status !== 'done' &&
                        isBefore(new Date(task.dueDate), startOfDay(new Date()));

                      return (
                        <tr key={task.id} className="transition-colors hover:bg-muted/30">
                          <td className="max-w-xs px-4 py-3">
                            <button
                              type="button"
                              onClick={() => openEditTask(task)}
                              className={cn(
                                'wrap-break-word text-left font-medium text-foreground hover:opacity-75 cursor-pointer',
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
                          <td className="max-w-44 px-4 py-3">
                            {(() => {
                              const taskProjects = getTaskProjects(task);
                              const primaryProject = taskProjects[0];
                              const extraProjectCount = Math.max(0, taskProjects.length - 1);
                              return (
                                <button
                                  type="button"
                                  onClick={() => selectSingleProjectFilter(primaryProject?.id)}
                                  title={
                                    taskProjects.length > 0
                                      ? taskProjects.map(p => p.name).join(', ')
                                      : DEFAULT_PROJECT_NAME
                                  }
                                  className="inline-flex max-w-full min-w-0 items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground cursor-pointer"
                                >
                                  <span
                                    className="h-2 w-2 shrink-0 rounded-full"
                                    style={{ backgroundColor: primaryProject?.color ?? '#64748B' }}
                                  />
                                  <span className="truncate">
                                    {primaryProject?.name ?? DEFAULT_PROJECT_NAME}
                                  </span>
                                  {extraProjectCount > 0 && (
                                    <span className="shrink-0 text-[10px] font-medium text-muted-foreground tabular-nums">
                                      +{extraProjectCount}
                                    </span>
                                  )}
                                </button>
                              );
                            })()}
                          </td>
                          <td className="px-4 py-3">
                            <Select
                              value={task.status}
                              onValueChange={v => handleStatusChange(task, v as TaskStatus)}
                            >
                              <SelectTrigger className="h-8 w-33 text-xs">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {TASK_COLUMNS.map(col => (
                                  <SelectItem
                                    key={col.id}
                                    value={col.id}
                                    disabled={isAutoTaskStatus(col.id)}
                                  >
                                    {col.title}
                                  </SelectItem>
                                ))}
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
                          <td className="max-w-55 px-4 py-3">
                            {(() => {
                              const taskLinks = getTaskLinks(task);
                              const primaryLink = taskLinks[0];
                              if (!primaryLink) {
                                return <span className="text-xs text-muted-foreground">—</span>;
                              }
                              const extraCount = taskLinks.length - 1;
                              const allTitles = taskLinks
                                .map(l => getLinkDisplayTitle(l.title, l.url))
                                .join(', ');
                              return (
                                <Link
                                  href={`/library/${primaryLink.id}`}
                                  title={allTitles}
                                  className="flex w-full min-w-0 max-w-full items-center gap-1.5 text-xs text-foreground underline-offset-4 hover:underline"
                                >
                                  <SourceTypeIcon
                                    sourceType={primaryLink.sourceType}
                                    className="h-3.5 w-3.5 shrink-0"
                                  />
                                  <span className="min-w-0 flex-1 truncate">
                                    {getLinkDisplayTitle(primaryLink.title, primaryLink.url)}
                                  </span>
                                  {extraCount > 0 && (
                                    <span className="shrink-0 rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground tabular-nums">
                                      +{extraCount}
                                    </span>
                                  )}
                                </Link>
                              );
                            })()}
                          </td>
                          <td
                            className={cn(
                              'whitespace-nowrap px-4 py-3 text-xs tabular-nums',
                              overdue ? 'font-medium text-destructive' : 'text-muted-foreground'
                            )}
                          >
                            {formatDateRange(task.startDate, task.dueDate, { includeYear: true }) ??
                              '—'}
                          </td>
                          <td className="px-4 py-3 text-right">{renderTaskMenu(task)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Compact List Cards */}
              <div className="space-y-2.5 md:hidden">
                {visibleListTasks.map(task => {
                  const overdue =
                    task.dueDate &&
                    task.status !== 'done' &&
                    isBefore(new Date(task.dueDate), startOfDay(new Date()));

                  return (
                    <div
                      key={task.id}
                      className="min-w-0 space-y-2.5 overflow-hidden rounded-xl border border-border bg-card p-3.5"
                    >
                      <div className="flex min-w-0 items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => openEditTask(task)}
                          className={cn(
                            'min-w-0 flex-1 wrap-break-word text-left text-sm font-medium leading-snug text-foreground',
                            task.status === 'done' && 'line-through text-muted-foreground'
                          )}
                        >
                          {task.title}
                        </button>
                        {renderTaskMenu(task)}
                      </div>

                      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1.5">
                        <Badge
                          variant={
                            task.status === 'at_risk'
                              ? 'destructive'
                              : task.status === 'not_started'
                                ? 'secondary'
                                : 'outline'
                          }
                          className="shrink-0 text-[11px]"
                        >
                          {taskStatusLabel(task.status)}
                        </Badge>
                        <Badge
                          variant={priorityBadgeVariant(task.priority)}
                          className="shrink-0 capitalize text-[11px]"
                        >
                          {task.priority}
                        </Badge>
                        {(() => {
                          const taskProjects = getTaskProjects(task);
                          const primaryProject = taskProjects[0];
                          const extraProjectCount = Math.max(0, taskProjects.length - 1);
                          if (!primaryProject && projects.length === 0) return null;
                          return (
                            <button
                              type="button"
                              onClick={() => selectSingleProjectFilter(primaryProject?.id)}
                              title={
                                taskProjects.length > 0
                                  ? taskProjects.map(p => p.name).join(', ')
                                  : DEFAULT_PROJECT_NAME
                              }
                              className="inline-flex max-w-full min-w-0 items-center gap-1.5 text-[11px] font-medium text-muted-foreground hover:text-foreground cursor-pointer"
                            >
                              <span
                                className="h-2 w-2 shrink-0 rounded-full"
                                style={{ backgroundColor: primaryProject?.color ?? '#64748B' }}
                              />
                              <span className="truncate">
                                {primaryProject?.name ?? DEFAULT_PROJECT_NAME}
                              </span>
                              {extraProjectCount > 0 && (
                                <span className="shrink-0 text-[10px] font-medium text-muted-foreground tabular-nums">
                                  +{extraProjectCount}
                                </span>
                              )}
                            </button>
                          );
                        })()}
                        {(() => {
                          const label = formatDateRange(task.startDate, task.dueDate);
                          if (!label) return null;
                          return (
                            <span
                              className={cn(
                                'inline-flex shrink-0 items-center gap-1 text-[11px] tabular-nums',
                                overdue ? 'font-medium text-destructive' : 'text-muted-foreground'
                              )}
                            >
                              <CalendarDays className="h-3 w-3" />
                              {label}
                            </span>
                          );
                        })()}
                      </div>

                      {(() => {
                        const taskLinks = getTaskLinks(task);
                        const primaryLink = taskLinks[0];
                        if (!primaryLink) return null;
                        const extraCount = taskLinks.length - 1;
                        const allTitles = taskLinks
                          .map(l => getLinkDisplayTitle(l.title, l.url))
                          .join(', ');
                        return (
                          <div className="min-w-0 border-t border-border/60 pt-2.5">
                            <Link
                              href={`/library/${primaryLink.id}`}
                              title={allTitles}
                              className="flex w-full min-w-0 items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
                            >
                              <SourceTypeIcon
                                sourceType={primaryLink.sourceType}
                                className="h-3.5 w-3.5 shrink-0"
                              />
                              <span className="min-w-0 flex-1 truncate underline-offset-4 hover:underline">
                                {getLinkDisplayTitle(primaryLink.title, primaryLink.url)}
                              </span>
                              {extraCount > 0 && (
                                <span className="shrink-0 rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground tabular-nums">
                                  +{extraCount}
                                </span>
                              )}
                            </Link>
                          </div>
                        );
                      })()}
                    </div>
                  );
                })}
              </div>

              {overflowedStatuses.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-xs text-muted-foreground">
                  <span className="tabular-nums">
                    Showing {visibleListTasks.length} of {filteredTasks.length} tasks (up to{' '}
                    {effectiveLimit} per status)
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {overflowedStatuses.map(col => (
                      <Link
                        key={col.id}
                        href={`/tasks/status/${col.id}`}
                        className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-2.5 py-1 font-medium text-foreground transition-colors hover:bg-muted/60"
                      >
                        <span>
                          {col.title} (+{col.hidden})
                        </span>
                        <ArrowRight className="h-3 w-3 shrink-0" />
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      <DeleteTaskDialog
        task={deletingTask}
        deleting={deleting}
        onCancel={() => setDeletingTask(null)}
        onConfirm={handleDeleteTask}
      />
    </div>
  );
}
