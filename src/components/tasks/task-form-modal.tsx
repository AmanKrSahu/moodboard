'use client';

import * as React from 'react';
import { CircleFadingPlus, FolderBookmark, Loader2 } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from '@/components/ui/toast';
import { DEFAULT_PROJECT_NAME } from '@/constants/projects.constant';
import { TASK_COLUMNS } from '@/constants/tasks.constant';
import { isAutoTaskStatus, isFutureStartDate, isPastDueDate } from '@/lib/utils/status';
import { useTaskMutations } from '@/hooks/api/use-vault';
import {
  useOptionalVaultActions,
  type LinkSummaryOption,
} from '@/components/vault/vault-action-context';
import { getLinkDisplayTitle } from '@/lib/utils/source';
import type { Project, Task, TaskPriority, TaskStatus } from '@/types';
import { Button } from '@/components/ui/button';
import { DatePicker } from '@/components/ui/date-picker';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { CollectionIcon } from '@/components/collections/collection-icon';
import { SourceTypeIcon } from '@/components/links/link-thumbnail';
import { MultiSelect, type MultiSelectOption } from '@/components/ui/multi-select';

function parseDateValue(isoString: string | null | undefined): Date | undefined {
  if (!isoString) return undefined;
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return undefined;
  return new Date(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate());
}

function TaskFormModalInner({
  onClose,
  links,
  projects,
  editingTask,
  defaultLinkId,
  defaultProjectId,
  defaultStatus,
}: {
  onClose: () => void;
  links: LinkSummaryOption[];
  projects: Project[];
  editingTask?: Task | null;
  defaultLinkId?: string | null;
  defaultProjectId?: string | null;
  defaultStatus: TaskStatus;
}) {
  const { createTask, updateTask } = useTaskMutations();
  const vaultActions = useOptionalVaultActions();
  const isEditing = Boolean(editingTask);

  const fallbackProjectId = React.useMemo(() => {
    if (defaultProjectId && projects.some(p => p.id === defaultProjectId)) {
      return defaultProjectId;
    }
    const misc = projects.find(
      p => p.isDefault || p.name.toLowerCase() === DEFAULT_PROJECT_NAME.toLowerCase()
    );
    return misc?.id ?? projects[0]?.id ?? '';
  }, [projects, defaultProjectId]);

  const [title, setTitle] = React.useState(editingTask?.title ?? '');
  const [description, setDescription] = React.useState(editingTask?.description ?? '');
  const [projectIds, setProjectIds] = React.useState<string[]>(() => {
    if (editingTask) {
      if (editingTask.projects && editingTask.projects.length > 0) {
        return editingTask.projects.map(p => p.id);
      }
      if (editingTask.projectId) {
        return [editingTask.projectId];
      }
    }
    return fallbackProjectId ? [fallbackProjectId] : [];
  });
  const [linkIds, setLinkIds] = React.useState<string[]>(() => {
    if (editingTask) {
      if (editingTask.links && editingTask.links.length > 0) {
        return editingTask.links.map(item => item.id);
      }
      return editingTask.linkId ? [editingTask.linkId] : [];
    }
    return defaultLinkId ? [defaultLinkId] : [];
  });
  const [status, setStatus] = React.useState<TaskStatus>(editingTask?.status ?? defaultStatus);
  const [priority, setPriority] = React.useState<TaskPriority>(editingTask?.priority ?? 'medium');
  const [startDate, setStartDate] = React.useState<Date | undefined>(() =>
    parseDateValue(editingTask?.startDate)
  );
  const [dueDate, setDueDate] = React.useState<Date | undefined>(() =>
    parseDateValue(editingTask?.dueDate)
  );
  const [submitting, setSubmitting] = React.useState(false);

  const projectOptions = React.useMemo<MultiSelectOption[]>(
    () =>
      projects.map(project => ({
        value: project.id,
        label: project.isDefault ? `${project.name} (Default)` : project.name,
        color: project.color,
        icon: (
          <CollectionIcon
            name={project.icon || (project.isDefault ? 'Inbox' : 'FolderBookmark')}
            className="h-3.5 w-3.5 shrink-0"
            style={{ color: project.color }}
          />
        ),
      })),
    [projects]
  );

  const linkOptions = React.useMemo<MultiSelectOption[]>(
    () =>
      links.map(item => ({
        value: item.id,
        label: getLinkDisplayTitle(item.title, item.url),
        color:
          item.sourceColor ?? item.collectionColor ?? item.collections?.[0]?.color ?? '#64748B',
        icon: (
          <SourceTypeIcon
            sourceType={item.sourceType}
            className="h-3.5 w-3.5 text-muted-foreground"
          />
        ),
      })),
    [links]
  );

  const activeProjectIds = React.useMemo(
    () => projectIds.filter(id => projects.some(p => p.id === id)),
    [projectIds, projects]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      toast.error('Task title is required.');
      return;
    }

    if (activeProjectIds.length === 0) {
      toast.error('Please select at least one project.');
      return;
    }

    if (startDate && dueDate && dueDate.getTime() < startDate.getTime()) {
      toast.error('Due date cannot be before start date.');
      return;
    }

    if (
      editingTask?.status === 'at_risk' &&
      status !== 'at_risk' &&
      status !== 'done' &&
      isPastDueDate(dueDate)
    ) {
      toast.error('Extend or clear the due date before changing status from At Risk.');
      return;
    }

    if (
      editingTask?.status === 'not_started' &&
      status !== 'not_started' &&
      status !== 'done' &&
      isFutureStartDate(startDate)
    ) {
      toast.error(
        'Move the start date to today or earlier before changing status from Not Started.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const resolvedProjectIds =
        activeProjectIds.length > 0
          ? Array.from(new Set(activeProjectIds))
          : fallbackProjectId
            ? [fallbackProjectId]
            : [];
      const resolvedProjectId = resolvedProjectIds[0] ?? null;
      const resolvedLinkIds = Array.from(new Set(linkIds.filter(Boolean)));
      const resolvedStartDate = startDate
        ? `${format(startDate, 'yyyy-MM-dd')}T12:00:00.000Z`
        : null;
      const resolvedDueDate = dueDate ? `${format(dueDate, 'yyyy-MM-dd')}T12:00:00.000Z` : null;

      if (isEditing && editingTask) {
        await updateTask({
          id: editingTask.id,
          title,
          description,
          projectId: resolvedProjectId,
          projectIds: resolvedProjectIds,
          linkId: resolvedLinkIds[0] ?? null,
          linkIds: resolvedLinkIds,
          status,
          priority,
          startDate: resolvedStartDate,
          dueDate: resolvedDueDate,
        });
      } else {
        await createTask({
          title,
          description,
          projectId: resolvedProjectId,
          projectIds: resolvedProjectIds,
          linkId: resolvedLinkIds[0] ?? null,
          linkIds: resolvedLinkIds,
          status,
          priority,
          startDate: resolvedStartDate,
          dueDate: resolvedDueDate,
        });
      }

      toast.success(isEditing ? 'Task updated' : 'Task created');
      onClose();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to save task.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>{isEditing ? 'Edit task' : 'New task'}</DialogTitle>
        <DialogDescription>Add details, status, and due date.</DialogDescription>
      </DialogHeader>

      <form onSubmit={handleSubmit} className="min-w-0 space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="task-title" required>
            Title
          </Label>
          <Input
            id="task-title"
            placeholder="e.g. Build prototype using prompt chaining"
            value={title}
            onChange={e => setTitle(e.target.value)}
            autoFocus
            required
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="task-description">Description</Label>
          <Textarea
            id="task-description"
            placeholder="Steps or context..."
            value={description}
            onChange={e => setDescription(e.target.value)}
            className="min-h-20"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="task-projects" required>
            Projects
          </Label>
          <MultiSelect
            triggerId="task-projects"
            size="default"
            minSelected={1}
            options={projectOptions}
            value={activeProjectIds}
            onChange={setProjectIds}
            placeholder="Miscellaneous (default)"
            emptyText="No projects yet"
            ariaLabel="Projects"
            summaryFormat="dots-count"
            searchable={projects.length > 5}
            searchPlaceholder="Search projects..."
            footer={
              vaultActions ? (
                <button
                  type="button"
                  onClick={() =>
                    vaultActions.openCreateProjectAndSelect(newProjectId => {
                      if (!newProjectId) return;
                      setProjectIds(prev =>
                        prev.includes(newProjectId) ? prev : [...prev, newProjectId]
                      );
                    })
                  }
                  className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs font-medium text-foreground transition-colors hover:bg-muted/70 cursor-pointer"
                >
                  <FolderBookmark className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                  <span>New project</span>
                </button>
              ) : undefined
            }
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="task-source-links">Source links</Label>
          <MultiSelect
            triggerId="task-source-links"
            size="default"
            options={linkOptions}
            value={linkIds}
            onChange={setLinkIds}
            placeholder="Select saved links or leave standalone..."
            emptyText="No saved links yet"
            ariaLabel="Source links"
            summaryFormat="dots-count"
            searchable
            searchPlaceholder="Search links..."
            footer={
              vaultActions ? (
                <button
                  type="button"
                  onClick={() =>
                    vaultActions.openQuickCaptureAndSelect(newLinkId => {
                      if (!newLinkId) return;
                      setLinkIds(prev => (prev.includes(newLinkId) ? prev : [...prev, newLinkId]));
                    })
                  }
                  className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs font-medium text-foreground transition-colors hover:bg-muted/70 cursor-pointer"
                >
                  <CircleFadingPlus className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                  <span>New link</span>
                </button>
              ) : undefined
            }
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="task-status" required>
              Status
            </Label>
            <Select value={status} onValueChange={v => setStatus(v as TaskStatus)}>
              <SelectTrigger id="task-status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TASK_COLUMNS.map(item => (
                  <SelectItem key={item.id} value={item.id} disabled={isAutoTaskStatus(item.id)}>
                    {item.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {isEditing && editingTask && isAutoTaskStatus(editingTask.status) && (
              <p className="text-[11px] text-muted-foreground">
                {editingTask.status === 'at_risk'
                  ? 'Extend or clear due date to recover from At Risk.'
                  : 'Move start date to today or earlier to begin.'}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="task-priority" required>
              Priority
            </Label>
            <Select value={priority} onValueChange={v => setPriority(v as TaskPriority)}>
              <SelectTrigger id="task-priority">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="low">Low</SelectItem>
                <SelectItem value="medium">Medium</SelectItem>
                <SelectItem value="high">High</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="task-start-date">Start date</Label>
            <DatePicker
              id="task-start-date"
              value={startDate}
              onChange={setStartDate}
              placeholder="Pick a date"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="task-due-date">Due date</Label>
            <DatePicker
              id="task-due-date"
              value={dueDate}
              onChange={setDueDate}
              placeholder="Pick a date"
            />
          </div>
        </div>

        <DialogFooter className="pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : isEditing ? (
              'Save'
            ) : (
              'Create task'
            )}
          </Button>
        </DialogFooter>
      </form>
    </>
  );
}

export function TaskFormModal({
  open,
  onOpenChange,
  links,
  projects = [],
  editingTask,
  defaultLinkId,
  defaultProjectId,
  defaultStatus = 'todo',
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  links: LinkSummaryOption[];
  projects?: Project[];
  editingTask?: Task | null;
  defaultLinkId?: string | null;
  defaultProjectId?: string | null;
  defaultStatus?: TaskStatus;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        {open ? (
          <TaskFormModalInner
            key={`${editingTask?.id ?? 'new'}-${defaultLinkId ?? 'none'}-${defaultProjectId ?? 'misc'}-${defaultStatus}`}
            onClose={() => onOpenChange(false)}
            links={links}
            projects={projects}
            editingTask={editingTask}
            defaultLinkId={defaultLinkId}
            defaultProjectId={defaultProjectId}
            defaultStatus={defaultStatus}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
