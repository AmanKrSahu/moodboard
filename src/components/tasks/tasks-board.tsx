'use client';

import * as React from 'react';
import Link from 'next/link';
import { format, isBefore, isAfter, addDays, startOfDay, endOfDay } from 'date-fns';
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

type DueFilter = 'overdue' | 'due_soon' | 'no_due_date';

function priorityBadgeVariant(priority: TaskPriority): 'destructive' | 'warning' | 'secondary' {
  if (priority === 'high') return 'destructive';
  if (priority === 'medium') return 'warning';
  return 'secondary';
}

function projectStatusLabel(status: ProjectStatus): string {
  return PROJECT_STATUSES.find(s => s.id === status)?.label ?? 'Active';
}

function projectStatusBadgeVariant(status: ProjectStatus): 'secondary' | 'warning' | 'success' {
  if (status === 'completed') return 'success';
  if (status === 'on_hold') return 'warning';
  return 'secondary';
}

export function TasksBoard({
  initialTasks,
  collections: initialCollections,
  initialProjects = [],
}: {
  initialTasks: Task[];
  collections: Collection[];
  initialProjects?: Project[];
}) {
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

  const [viewMode, setViewMode] = React.useState<'kanban' | 'list'>('kanban');
  const [search, setSearch] = React.useState('');
  const [selectedProjectId, setSelectedProjectId] = React.useState<string>('all');
  const [statusFilters, setStatusFilters] = React.useState<TaskStatus[]>([]);
  const [priorityFilters, setPriorityFilters] = React.useState<TaskPriority[]>([]);
  const [dueFilters, setDueFilters] = React.useState<DueFilter[]>([]);
  const [collectionFilters, setCollectionFilters] = React.useState<string[]>([]);
  const [sourceFilters, setSourceFilters] = React.useState<string[]>([]);

  const [draggingTaskId, setDraggingTaskId] = React.useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = React.useState<TaskStatus | null>(null);

  const activeProjectId = React.useMemo(() => {
    if (selectedProjectId === 'all') return 'all';
    return projects.some(p => p.id === selectedProjectId) ? selectedProjectId : 'all';
  }, [selectedProjectId, projects]);

  const selectedProject = React.useMemo(
    () =>
      activeProjectId === 'all' ? null : (projects.find(p => p.id === activeProjectId) ?? null),
    [activeProjectId, projects]
  );

  const selectedProjectStats = React.useMemo(() => {
    if (!selectedProject) return null;
    const projectTasks = tasks.filter(t =>
      selectedProject.isDefault
        ? !t.projectId || t.projectId === selectedProject.id
        : t.projectId === selectedProject.id
    );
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

  const statusOptions = React.useMemo<MultiSelectOption[]>(
    () => [
      { value: 'todo', label: 'Todo' },
      { value: 'in_progress', label: 'In Progress' },
      { value: 'done', label: 'Done' },
    ],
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

    return tasks.filter(task => {
      if (selectedProject) {
        const matchesSelectedProject = selectedProject.isDefault
          ? !task.projectId || task.projectId === selectedProject.id
          : task.projectId === selectedProject.id;
        if (!matchesSelectedProject) return false;
      }

      if (statusFilters.length > 0 && !statusFilters.includes(task.status)) return false;
      if (priorityFilters.length > 0 && !priorityFilters.includes(task.priority)) return false;

      if (activeCollectionFilters.length > 0) {
        const taskColIds =
          task.collections && task.collections.length > 0
            ? task.collections.map(c => c.id)
            : task.collectionId
              ? [task.collectionId]
              : [];
        const matchesCollection = activeCollectionFilters.some(filterId => {
          if (filterId === 'standalone') return task.linkId === null;
          return taskColIds.includes(filterId);
        });
        if (!matchesCollection) return false;
      }

      if (
        activeSourceFilters.length > 0 &&
        (!task.linkSourceId || !activeSourceFilters.includes(task.linkSourceId))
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
        const haystack = [
          task.title,
          task.description ?? '',
          task.projectName ?? DEFAULT_PROJECT_NAME,
          task.linkTitle ?? '',
          task.linkSourceName ?? '',
          task.collectionName ?? '',
          ...(task.collections?.map(c => c.name) ?? []),
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });
  }, [
    tasks,
    selectedProject,
    search,
    statusFilters,
    priorityFilters,
    dueFilters,
    activeCollectionFilters,
    activeSourceFilters,
  ]);

  const popoverFilterCount =
    statusFilters.length +
    priorityFilters.length +
    dueFilters.length +
    activeCollectionFilters.length +
    activeSourceFilters.length;

  const hasFilters = search.trim() !== '' || activeProjectId !== 'all' || popoverFilterCount > 0;

  const clearFilters = () => {
    setSearch('');
    setSelectedProjectId('all');
    setStatusFilters([]);
    setPriorityFilters([]);
    setDueFilters([]);
    setCollectionFilters([]);
    setSourceFilters([]);
  };

  const resolveTaskProjectId = (projectId: string | null | undefined) => {
    if (projectId && projects.some(p => p.id === projectId)) return projectId;
    return (
      projects.find(p => p.isDefault || p.name.toLowerCase() === DEFAULT_PROJECT_NAME.toLowerCase())
        ?.id ?? 'all'
    );
  };

  const renderTaskMenu = (task: Task) => (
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
        {task.projectId && (
          <DropdownMenuItem asChild>
            <Link href={`/projects/${task.projectId}`}>
              <FolderBookmark className="h-4 w-4" />
              Open project
            </Link>
          </DropdownMenuItem>
        )}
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

        <div className="flex flex-wrap items-center gap-2">
          {projects.length > 0 && (
            <Select value={activeProjectId} onValueChange={setSelectedProjectId}>
              <SelectTrigger
                className="h-9 w-full bg-card text-xs sm:w-46"
                aria-label="Filter by project"
              >
                <div className="flex min-w-0 items-center gap-2">
                  {selectedProject ? (
                    <CollectionIcon
                      name={
                        selectedProject.icon ||
                        (selectedProject.isDefault ? 'Inbox' : 'FolderBookmark')
                      }
                      className="h-3.5 w-3.5 shrink-0"
                      style={{ color: selectedProject.color }}
                    />
                  ) : (
                    <FolderBookmark className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                  )}
                  <SelectValue placeholder="All projects" />
                </div>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All projects</SelectItem>
                {projects.map(project => (
                  <SelectItem key={project.id} value={project.id}>
                    <span className="inline-flex items-center gap-2">
                      <CollectionIcon
                        name={project.icon || (project.isDefault ? 'Inbox' : 'FolderBookmark')}
                        className="h-3.5 w-3.5 shrink-0"
                        style={{ color: project.color }}
                      />
                      <span className="truncate">{project.name}</span>
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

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

              <div className="grid grid-cols-2 items-start gap-2.5">
                <div className="space-y-1.5">
                  <Label className="text-[11px] text-muted-foreground">Status</Label>
                  <MultiSelect
                    options={statusOptions}
                    value={statusFilters}
                    onChange={vals => setStatusFilters(vals as TaskStatus[])}
                    placeholder="All statuses"
                  />
                </div>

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
            className="h-9"
            onClick={() => openCreateTask({ defaultProjectId: defaultCreateProjectId })}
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
                onClick={() => setSelectedProjectId('all')}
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
                  'flex min-h-60 flex-col rounded-2xl border border-border/80 bg-muted/35 p-3 transition-colors dark:bg-muted/20',
                  isDropTarget && 'border-primary/60 bg-muted/65'
                )}
              >
                <div className="flex items-center justify-between px-1 pb-3">
                  <div className="flex items-center gap-2">
                    <Icon className={cn('h-4 w-4', col.accentClass)} />
                    <h2 className="text-sm font-semibold tracking-tight text-foreground">
                      {col.title}
                    </h2>
                    <span className="rounded-full bg-card px-2 py-0.5 text-[11px] font-medium text-muted-foreground border border-border tabular-nums">
                      {colTasks.length}
                    </span>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    className="h-7 w-7 text-muted-foreground hover:text-foreground"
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
                </div>

                <div className="flex-1 space-y-2.5">
                  {colTasks.length === 0 ? (
                    <div className="flex h-28 items-center justify-center rounded-xl border border-dashed border-border bg-background/60 px-4 text-center text-xs text-muted-foreground">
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

                              {(task.projectName || projects.length > 0) && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setSelectedProjectId(resolveTaskProjectId(task.projectId))
                                  }
                                  title={`Filter by ${task.projectName ?? DEFAULT_PROJECT_NAME}`}
                                  className="inline-flex max-w-36 items-center gap-1.5 text-[11px] font-medium text-muted-foreground hover:text-foreground cursor-pointer"
                                >
                                  <span
                                    className="h-2 w-2 shrink-0 rounded-full"
                                    style={{
                                      backgroundColor: task.projectColor ?? '#64748B',
                                    }}
                                  />
                                  <span className="truncate">
                                    {task.projectName ?? DEFAULT_PROJECT_NAME}
                                  </span>
                                </button>
                              )}
                            </div>

                            {task.dueDate && (
                              <span
                                className={cn(
                                  'inline-flex shrink-0 items-center gap-1 text-[11px] tabular-nums',
                                  overdue ? 'font-medium text-destructive' : 'text-muted-foreground'
                                )}
                              >
                                <CalendarDays className="h-3 w-3" />
                                {format(new Date(task.dueDate), 'MMM d')}
                              </span>
                            )}
                          </div>

                          {task.linkId && task.linkUrl && (
                            <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-border/60 pt-2">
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
                          )}

                          {/* Accessible Mobile & Keyboard Status Switcher */}
                          <div className="mt-2.5 flex items-center gap-1 border-t border-border/60 pt-2 lg:hidden">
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
                      <th className="px-4 py-3">Due</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredTasks.map(task => {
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
                                'text-left font-medium text-foreground hover:opacity-75 cursor-pointer',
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
                            <button
                              type="button"
                              onClick={() =>
                                setSelectedProjectId(resolveTaskProjectId(task.projectId))
                              }
                              className="inline-flex max-w-full items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground cursor-pointer"
                            >
                              <span
                                className="h-2 w-2 shrink-0 rounded-full"
                                style={{ backgroundColor: task.projectColor ?? '#64748B' }}
                              />
                              <span className="truncate">
                                {task.projectName ?? DEFAULT_PROJECT_NAME}
                              </span>
                            </button>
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
                          <td className="max-w-55 px-4 py-3">
                            {task.linkId && task.linkUrl ? (
                              <Link
                                href={`/library/${task.linkId}`}
                                className="inline-flex max-w-full items-center gap-1.5 text-xs text-foreground underline-offset-4 hover:underline truncate"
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
                              <span className="text-xs text-muted-foreground">—</span>
                            )}
                          </td>
                          <td
                            className={cn(
                              'whitespace-nowrap px-4 py-3 text-xs tabular-nums',
                              overdue ? 'font-medium text-destructive' : 'text-muted-foreground'
                            )}
                          >
                            {task.dueDate ? format(new Date(task.dueDate), 'MMM d, yyyy') : '—'}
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
                {filteredTasks.map(task => {
                  const overdue =
                    task.dueDate &&
                    task.status !== 'done' &&
                    isBefore(new Date(task.dueDate), startOfDay(new Date()));

                  return (
                    <div
                      key={task.id}
                      className="space-y-2.5 rounded-xl border border-border bg-card p-3.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => openEditTask(task)}
                          className={cn(
                            'text-left text-sm font-medium text-foreground',
                            task.status === 'done' && 'line-through text-muted-foreground'
                          )}
                        >
                          {task.title}
                        </button>
                        {renderTaskMenu(task)}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline" className="text-[11px]">
                          {taskStatusLabel(task.status)}
                        </Badge>
                        <Badge
                          variant={priorityBadgeVariant(task.priority)}
                          className="capitalize text-[11px]"
                        >
                          {task.priority}
                        </Badge>
                        {(task.projectName || projects.length > 0) && (
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedProjectId(resolveTaskProjectId(task.projectId))
                            }
                            className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground hover:text-foreground cursor-pointer"
                          >
                            <span
                              className="h-2 w-2 shrink-0 rounded-full"
                              style={{ backgroundColor: task.projectColor ?? '#64748B' }}
                            />
                            <span className="truncate">
                              {task.projectName ?? DEFAULT_PROJECT_NAME}
                            </span>
                          </button>
                        )}
                        {task.dueDate && (
                          <span
                            className={cn(
                              'inline-flex items-center gap-1 text-[11px] tabular-nums',
                              overdue ? 'font-medium text-destructive' : 'text-muted-foreground'
                            )}
                          >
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
                          <SourceTypeIcon
                            sourceType={task.linkSourceType}
                            className="h-3.5 w-3.5"
                          />
                          <span className="truncate">
                            {getLinkDisplayTitle(task.linkTitle, task.linkUrl)}
                          </span>
                        </Link>
                      )}
                    </div>
                  );
                })}
              </div>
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
