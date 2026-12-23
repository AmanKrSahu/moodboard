'use client';

import * as React from 'react';
import Link from 'next/link';
import { isBefore, startOfDay } from 'date-fns';
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  CircleFadingPlus,
  Ellipsis,
  FolderBookmark,
  ListChecks,
  Search,
  SquarePen,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from '@/components/ui/toast';
import { PROJECT_STATUSES } from '@/constants/projects.constant';
import { TASK_COLUMNS } from '@/constants/tasks.constant';
import { useProjectMutations } from '@/hooks/api/use-vault';
import { useVaultActions } from '@/components/vault/vault-action-context';
import { getLinkDisplayTitle } from '@/lib/utils/source';
import {
  compareProjectsByEndDate,
  compareTasksByPriorityAndDueDate,
  formatDateRange,
  getTaskLinks,
  taskBelongsToProject,
} from '@/lib/utils/task';
import { isAutoProjectStatus, isAutoTaskStatus } from '@/lib/utils/status';
import type {
  Project,
  ProjectStatus,
  ProjectTaskCounts,
  Task,
  TaskPriority,
  TaskStatus,
} from '@/types';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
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
import { CollectionIcon } from '@/components/collections/collection-icon';
import { SourceTypeIcon } from '@/components/links/link-thumbnail';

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

function priorityBadgeVariant(priority: TaskPriority): 'destructive' | 'warning' | 'secondary' {
  if (priority === 'high') return 'destructive';
  if (priority === 'medium') return 'warning';
  return 'secondary';
}

function computeProjectCounts(project: Project, tasks: Task[]): ProjectTaskCounts {
  const projectTasks = tasks.filter(t => taskBelongsToProject(t, project));
  const todayStart = startOfDay(new Date());

  let notStarted = 0;
  let todo = 0;
  let inProgress = 0;
  let atRisk = 0;
  let done = 0;
  let overdue = 0;

  for (const task of projectTasks) {
    if (task.status === 'not_started') notStarted++;
    else if (task.status === 'todo') todo++;
    else if (task.status === 'in_progress') inProgress++;
    else if (task.status === 'at_risk') atRisk++;
    else if (task.status === 'done') done++;

    if (task.status !== 'done' && task.dueDate && isBefore(new Date(task.dueDate), todayStart)) {
      overdue++;
    }
  }

  return {
    total: projectTasks.length,
    not_started: notStarted,
    todo,
    in_progress: inProgress,
    at_risk: atRisk,
    done,
    overdue,
  };
}

export function ProjectTracker({
  projects,
  tasks,
  selectedProjectId,
  onSelectProject,
  onTaskStatusChange,
  onDeleteTask,
  backHref,
}: {
  projects: Project[];
  tasks: Task[];
  selectedProjectId: string | null;
  onSelectProject: (projectId: string | null) => void;
  onTaskStatusChange: (task: Task, nextStatus: TaskStatus) => Promise<void>;
  onDeleteTask: (task: Task) => void;
  backHref?: string;
}) {
  const { openCreateProject, openEditProject, openCreateTask, openEditTask } = useVaultActions();
  const { updateProjectStatus, deleteProject } = useProjectMutations();

  const [search, setSearch] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<'all' | ProjectStatus>('all');
  const [taskStatusFilter, setTaskStatusFilter] = React.useState<'all' | TaskStatus>('all');
  const [taskSearch, setTaskSearch] = React.useState('');
  const [deletingProject, setDeletingProject] = React.useState<Project | null>(null);
  const [busy, setBusy] = React.useState(false);

  const selectedProject = React.useMemo(
    () => (selectedProjectId ? (projects.find(p => p.id === selectedProjectId) ?? null) : null),
    [projects, selectedProjectId]
  );

  const projectCountsMap = React.useMemo(() => {
    const map = new Map<string, ProjectTaskCounts>();
    for (const project of projects) {
      map.set(project.id, computeProjectCounts(project, tasks));
    }
    return map;
  }, [projects, tasks]);

  const filteredProjects = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects
      .filter(project => {
        if (statusFilter !== 'all' && project.status !== statusFilter) return false;
        if (q) {
          const hay = `${project.name} ${project.description ?? ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort(compareProjectsByEndDate);
  }, [projects, search, statusFilter]);

  const selectedProjectTasks = React.useMemo(() => {
    if (!selectedProject) return [];
    const q = taskSearch.trim().toLowerCase();
    return tasks
      .filter(task => {
        if (!taskBelongsToProject(task, selectedProject)) return false;
        if (taskStatusFilter !== 'all' && task.status !== taskStatusFilter) return false;
        if (q) {
          const linkHay = getTaskLinks(task)
            .map(link => `${link.title ?? ''} ${link.url}`)
            .join(' ');
          const hay = `${task.title} ${task.description ?? ''} ${linkHay}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort(compareTasksByPriorityAndDueDate);
  }, [selectedProject, tasks, taskStatusFilter, taskSearch]);

  const handleProjectStatusChange = async (project: Project, nextStatus: ProjectStatus) => {
    if (project.status === nextStatus) return;
    if (isAutoProjectStatus(nextStatus)) {
      toast.info(
        'At Risk and Not Started are managed automatically based on start and target dates.'
      );
      return;
    }
    try {
      await updateProjectStatus(project.id, nextStatus);
      toast.success(`Project marked as ${projectStatusLabel(nextStatus)}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to update project status.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingProject) return;
    setBusy(true);
    try {
      const res = await deleteProject(deletingProject.id);
      const moved = res.data?.movedCount ?? 0;
      toast.success(
        moved > 0
          ? `Deleted "${deletingProject.name}" and moved ${moved} ${moved === 1 ? 'task' : 'tasks'} to Miscellaneous`
          : `Deleted "${deletingProject.name}"`
      );
      if (selectedProjectId === deletingProject.id) {
        onSelectProject(null);
      }
      setDeletingProject(null);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to delete project.');
    } finally {
      setBusy(false);
    }
  };

  if (selectedProject) {
    const counts = projectCountsMap.get(selectedProject.id) ?? selectedProject.taskCounts;
    const pct = counts.total > 0 ? Math.round((counts.done / counts.total) * 100) : 0;

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {backHref ? (
            <Button
              variant="ghost"
              size="sm"
              asChild
              className="gap-1.5 text-muted-foreground hover:text-foreground"
            >
              <Link href={backHref}>
                <ArrowLeft className="h-4 w-4" />
                All projects
              </Link>
            </Button>
          ) : (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setTaskSearch('');
                setTaskStatusFilter('all');
                onSelectProject(null);
              }}
              className="gap-1.5 text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="h-4 w-4" />
              All projects
            </Button>
          )}

          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:flex-nowrap">
            <Select
              value={selectedProject.status}
              onValueChange={v =>
                void handleProjectStatusChange(selectedProject, v as ProjectStatus)
              }
            >
              <SelectTrigger className="h-8 w-33 text-xs" aria-label="Project status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PROJECT_STATUSES.map(item => (
                  <SelectItem key={item.id} value={item.id} disabled={isAutoProjectStatus(item.id)}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => openEditProject(selectedProject)}
            >
              <SquarePen className="h-3.5 w-3.5" />
              Edit
            </Button>

            <Button
              type="button"
              size="sm"
              className="ml-auto sm:ml-0"
              onClick={() => openCreateTask({ defaultProjectId: selectedProject.id })}
            >
              <CircleFadingPlus className="h-4 w-4" />
              Add Task
            </Button>
          </div>
        </div>

        {/* Selected Project Overview Card */}
        <div className="rounded-xl border border-border bg-card p-5 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-3 min-w-0">
              <span
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border bg-background"
                style={{ borderColor: selectedProject.color }}
              >
                <CollectionIcon
                  name={
                    selectedProject.icon || (selectedProject.isDefault ? 'Inbox' : 'FolderBookmark')
                  }
                  className="h-5 w-5"
                  style={{ color: selectedProject.color }}
                />
              </span>
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-semibold tracking-tight text-foreground">
                    {selectedProject.name}
                  </h2>
                  {selectedProject.isDefault && (
                    <Badge variant="outline" className="text-[11px]">
                      Built-in
                    </Badge>
                  )}
                  <Badge variant={projectStatusBadgeVariant(selectedProject.status)}>
                    {projectStatusLabel(selectedProject.status)}
                  </Badge>
                </div>
                {selectedProject.description && (
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {selectedProject.description}
                  </p>
                )}
              </div>
            </div>

            {(() => {
              const label = formatDateRange(selectedProject.startDate, selectedProject.dueDate, {
                includeYear: true,
                targetPrefix: true,
              });
              if (!label) return null;
              return (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-2.5 py-1 text-xs text-muted-foreground tabular-nums shrink-0">
                  <CalendarDays className="h-3.5 w-3.5" />
                  {label}
                </span>
              );
            })()}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-muted-foreground tabular-nums">
              <span>
                {counts.done} of {counts.total} {counts.total === 1 ? 'task' : 'tasks'} completed
              </span>
              <span className="font-medium text-foreground">{pct}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{ width: `${pct}%`, backgroundColor: selectedProject.color }}
              />
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-muted-foreground tabular-nums">
              <span className="rounded-full border border-border bg-background px-2.5 py-0.5">
                {counts.todo} Todo
              </span>
              <span className="rounded-full border border-border bg-background px-2.5 py-0.5">
                {counts.in_progress} In Progress
              </span>
              <span className="rounded-full border border-border bg-background px-2.5 py-0.5">
                {counts.done} Done
              </span>
              {counts.overdue > 0 && (
                <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-red-700 dark:bg-red-500/15 dark:text-red-300">
                  {counts.overdue} Overdue
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Project Tasks Filter Bar */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              value={taskSearch}
              onChange={e => setTaskSearch(e.target.value)}
              placeholder={`Search tasks in ${selectedProject.name}...`}
              className="h-9 pl-10 pr-9"
            />
            {taskSearch && (
              <button
                type="button"
                onClick={() => setTaskSearch('')}
                aria-label="Clear project task search"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <Select
            value={taskStatusFilter}
            onValueChange={v => setTaskStatusFilter(v as 'all' | TaskStatus)}
          >
            <SelectTrigger
              className="h-9 w-full text-xs sm:w-37.5"
              aria-label="Filter project tasks"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              {TASK_COLUMNS.map(col => (
                <SelectItem key={col.id} value={col.id}>
                  {col.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Selected Project Tasks List */}
        {selectedProjectTasks.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card px-6 py-12 text-center">
            <ListChecks className="h-8 w-8 text-muted-foreground" />
            <h3 className="mt-3 text-sm font-semibold">No tasks in {selectedProject.name}</h3>
            <p className="mt-1 max-w-sm text-xs text-muted-foreground">
              {counts.total === 0
                ? 'Add a task to start tracking work under this project.'
                : 'Try clearing your search or status filter.'}
            </p>
            <Button
              type="button"
              size="sm"
              className="mt-4"
              onClick={() => openCreateTask({ defaultProjectId: selectedProject.id })}
            >
              <CircleFadingPlus className="h-4 w-4" />
              Add Task
            </Button>
          </div>
        ) : (
          <div className="space-y-2.5">
            {selectedProjectTasks.map(task => {
              const overdue =
                task.dueDate &&
                task.status !== 'done' &&
                isBefore(new Date(task.dueDate), startOfDay(new Date()));

              return (
                <div
                  key={task.id}
                  className="flex min-w-0 flex-col gap-3 overflow-hidden rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                >
                  <div className="min-w-0 flex-1 space-y-1.5 overflow-hidden">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEditTask(task)}
                        className={cn(
                          'min-w-0 wrap-break-word text-left text-sm font-medium hover:opacity-75 cursor-pointer',
                          task.status === 'done' && 'line-through text-muted-foreground'
                        )}
                      >
                        {task.title}
                      </button>
                      <Badge
                        variant={priorityBadgeVariant(task.priority)}
                        className="shrink-0 capitalize text-[11px]"
                      >
                        {task.priority}
                      </Badge>
                      {(() => {
                        const label = formatDateRange(task.startDate, task.dueDate);
                        if (!label) return null;
                        return (
                          <span
                            className={cn(
                              'inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] tabular-nums',
                              overdue
                                ? 'bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-300'
                                : 'bg-muted text-muted-foreground'
                            )}
                          >
                            <CalendarDays className="h-3 w-3" />
                            {label}
                          </span>
                        );
                      })()}
                    </div>

                    {task.description && (
                      <p className="line-clamp-1 text-xs text-muted-foreground">
                        {task.description}
                      </p>
                    )}

                    {(() => {
                      const taskLinks = getTaskLinks(task);
                      const primaryLink = taskLinks[0];
                      if (!primaryLink) return null;
                      const extraCount = taskLinks.length - 1;
                      return (
                        <Link
                          href={`/library/${primaryLink.id}`}
                          title={taskLinks.map(l => getLinkDisplayTitle(l.title, l.url)).join(', ')}
                          className="flex w-fit max-w-full min-w-0 items-center gap-1.5 overflow-hidden text-xs text-foreground underline-offset-4 hover:underline"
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
                  </div>

                  <div className="flex items-center justify-between gap-2 sm:justify-end shrink-0">
                    <Select
                      value={task.status}
                      onValueChange={v => void onTaskStatusChange(task, v as TaskStatus)}
                    >
                      <SelectTrigger
                        className="h-8 w-32 text-xs"
                        aria-label={`Status for ${task.title}`}
                      >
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

                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          className="h-8 w-8"
                          aria-label={`Actions for ${task.title}`}
                        >
                          <Ellipsis className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onSelect={() => openEditTask(task)}>
                          <SquarePen className="h-4 w-4" />
                          Edit task
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          onSelect={() => onDeleteTask(task)}
                          className="text-red-600 focus:text-red-600 dark:text-red-400"
                        >
                          <Trash2 className="h-4 w-4" />
                          Delete task
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search projects..."
            className="h-9 pl-10 pr-9"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear project search"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:flex-nowrap">
          <Select
            value={statusFilter}
            onValueChange={v => setStatusFilter(v as 'all' | ProjectStatus)}
          >
            <SelectTrigger className="h-9 w-37.5 text-xs" aria-label="Filter projects by status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              {PROJECT_STATUSES.map(item => (
                <SelectItem key={item.id} value={item.id}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button type="button" className="ml-auto h-9 sm:ml-0" onClick={openCreateProject}>
            <CircleFadingPlus className="h-4 w-4" />
            New Project
          </Button>
        </div>
      </div>

      {filteredProjects.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card px-6 py-14 text-center">
          <FolderBookmark className="h-8 w-8 text-muted-foreground" />
          <h3 className="mt-3 text-sm font-semibold">
            {projects.length === 0 ? 'No projects yet' : 'No matching projects'}
          </h3>
          <p className="mt-1 max-w-sm text-xs text-muted-foreground">
            {projects.length === 0
              ? 'Create a project to group tasks and monitor progress.'
              : 'Adjust your search or status filter to see matching projects.'}
          </p>
          <Button type="button" size="sm" className="mt-4" onClick={openCreateProject}>
            <CircleFadingPlus className="h-4 w-4" />
            New Project
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredProjects.map(project => {
            const counts = projectCountsMap.get(project.id) ?? project.taskCounts;
            const pct = counts.total > 0 ? Math.round((counts.done / counts.total) * 100) : 0;

            return (
              <div
                key={project.id}
                className="group flex flex-col justify-between rounded-xl border border-border bg-card p-5 transition-colors hover:border-foreground/25"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectProject(project.id)}
                      className="flex min-w-0 items-center gap-3 text-left cursor-pointer"
                    >
                      <span
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border bg-background"
                        style={{ borderColor: project.color }}
                      >
                        <CollectionIcon
                          name={project.icon || (project.isDefault ? 'Inbox' : 'FolderBookmark')}
                          className="h-4 w-4"
                          style={{ color: project.color }}
                        />
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="h-2 w-2 rounded-full shrink-0"
                            style={{ backgroundColor: project.color }}
                          />
                          <h3 className="truncate text-[15px] font-semibold tracking-tight text-foreground group-hover:opacity-75">
                            {project.name}
                          </h3>
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                          <Badge
                            variant={projectStatusBadgeVariant(project.status)}
                            className="text-[10px]"
                          >
                            {projectStatusLabel(project.status)}
                          </Badge>
                          {project.isDefault && (
                            <Badge variant="outline" className="text-[10px]">
                              Default
                            </Badge>
                          )}
                        </div>
                      </div>
                    </button>

                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          className="h-7 w-7 shrink-0"
                          aria-label={`Actions for ${project.name}`}
                        >
                          <Ellipsis className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onSelect={() => onSelectProject(project.id)}>
                          <FolderBookmark className="h-4 w-4" />
                          Track project
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onSelect={() => openCreateTask({ defaultProjectId: project.id })}
                        >
                          <CircleFadingPlus className="h-4 w-4" />
                          Add task here
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => openEditProject(project)}>
                          <SquarePen className="h-4 w-4" />
                          Edit project
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuLabel>Status</DropdownMenuLabel>
                        {PROJECT_STATUSES.map(item => (
                          <DropdownMenuItem
                            key={item.id}
                            disabled={isAutoProjectStatus(item.id)}
                            onSelect={() => void handleProjectStatusChange(project, item.id)}
                          >
                            {item.label} {project.status === item.id ? '✓' : ''}
                          </DropdownMenuItem>
                        ))}
                        {!project.isDefault && (
                          <>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              onSelect={() => setDeletingProject(project)}
                              className="text-red-600 focus:text-red-600 dark:text-red-400 dark:focus:text-red-400"
                            >
                              <Trash2 className="h-4 w-4" />
                              Delete project
                            </DropdownMenuItem>
                          </>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>

                  {project.description ? (
                    <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                      {project.description}
                    </p>
                  ) : (
                    <p className="text-xs italic text-muted-foreground/75">No description</p>
                  )}

                  <div className="space-y-2 pt-0.5">
                    <div className="flex items-center justify-between text-[11px] text-muted-foreground tabular-nums">
                      <span>
                        {counts.done}/{counts.total} {counts.total === 1 ? 'task' : 'tasks'} done
                      </span>
                      <span className="font-medium text-foreground">{pct}%</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${pct}%`, backgroundColor: project.color }}
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground tabular-nums">
                    {(counts.not_started ?? 0) > 0 && (
                      <span className="rounded-full border border-border bg-background px-2 py-0.5">
                        {counts.not_started} Not Started
                      </span>
                    )}
                    <span className="rounded-full border border-border bg-background px-2 py-0.5">
                      {counts.todo} Todo
                    </span>
                    <span className="rounded-full border border-border bg-background px-2 py-0.5">
                      {counts.in_progress} In Progress
                    </span>
                    {(counts.at_risk ?? 0) > 0 && (
                      <span className="rounded-full bg-red-50 px-2 py-0.5 text-red-700 dark:bg-red-500/15 dark:text-red-300">
                        {counts.at_risk} At Risk
                      </span>
                    )}
                    <span className="rounded-full border border-border bg-background px-2 py-0.5">
                      {counts.done} Done
                    </span>
                    {counts.overdue > 0 && (
                      <span className="rounded-full bg-red-50 px-2 py-0.5 text-red-700 dark:bg-red-500/15 dark:text-red-300">
                        {counts.overdue} Overdue
                      </span>
                    )}
                  </div>

                  {(() => {
                    const label = formatDateRange(project.startDate, project.dueDate);
                    if (!label) return null;
                    return (
                      <div className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground tabular-nums">
                        <CalendarDays className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{label}</span>
                      </div>
                    );
                  })()}
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-border pt-3">
                  <button
                    type="button"
                    onClick={() => openCreateTask({ defaultProjectId: project.id })}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    <CircleFadingPlus className="h-3.5 w-3.5" />
                    Add task
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectProject(project.id)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-foreground underline-offset-4 hover:underline cursor-pointer"
                  >
                    Track project
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Dialog
        open={Boolean(deletingProject)}
        onOpenChange={open => !open && setDeletingProject(null)}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete project?</DialogTitle>
            <DialogDescription>
              {deletingProject &&
              (projectCountsMap.get(deletingProject.id)?.total ??
                deletingProject.taskCounts.total) > 0
                ? `"${deletingProject.name}" will be deleted. Its tasks will move to Miscellaneous.`
                : `Delete "${deletingProject?.name}" permanently?`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDeletingProject(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleConfirmDelete}
              disabled={busy}
            >
              {busy ? 'Deleting...' : 'Delete'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
