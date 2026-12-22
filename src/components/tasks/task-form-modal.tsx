'use client';

import * as React from 'react';
import { CircleFadingPlus, FolderBookmark, Loader2 } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from '@/components/ui/toast';
import { DEFAULT_PROJECT_NAME } from '@/constants/projects.constant';
import { useTaskMutations } from '@/hooks/api/use-vault';
import {
  useOptionalVaultActions,
  type LinkSummaryOption,
} from '@/components/vault/vault-action-context';
import { getLinkDisplayTitle, getPlatformLabel } from '@/lib/utils/source';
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
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { CollectionIcon } from '@/components/collections/collection-icon';
import { SourceTypeIcon } from '@/components/links/link-thumbnail';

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
  const [projectId, setProjectId] = React.useState<string>(
    editingTask?.projectId ?? fallbackProjectId
  );
  const [linkId, setLinkId] = React.useState<string>(
    editingTask ? (editingTask.linkId ?? '') : (defaultLinkId ?? '')
  );
  const [status, setStatus] = React.useState<TaskStatus>(editingTask?.status ?? defaultStatus);
  const [priority, setPriority] = React.useState<TaskPriority>(editingTask?.priority ?? 'medium');
  const [dueDate, setDueDate] = React.useState<Date | undefined>(() =>
    parseDateValue(editingTask?.dueDate)
  );
  const [submitting, setSubmitting] = React.useState(false);

  const activeProjectId =
    projectId && projects.some(p => p.id === projectId) ? projectId : fallbackProjectId;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      toast.error('Task title is required.');
      return;
    }

    setSubmitting(true);
    try {
      const resolvedProjectId = activeProjectId ? activeProjectId : null;
      const resolvedLinkId = linkId ? linkId : null;
      const resolvedDueDate = dueDate ? `${format(dueDate, 'yyyy-MM-dd')}T12:00:00.000Z` : null;

      if (isEditing && editingTask) {
        await updateTask({
          id: editingTask.id,
          title,
          description,
          projectId: resolvedProjectId,
          linkId: resolvedLinkId,
          status,
          priority,
          dueDate: resolvedDueDate,
        });
      } else {
        await createTask({
          title,
          description,
          projectId: resolvedProjectId,
          linkId: resolvedLinkId,
          status,
          priority,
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
          <Label htmlFor="task-project">Project</Label>
          <Select
            value={activeProjectId}
            onValueChange={v => {
              if (v === '__new__') {
                vaultActions?.openCreateProjectAndSelect(newProjectId => {
                  if (newProjectId) setProjectId(newProjectId);
                });
                return;
              }
              setProjectId(v);
            }}
          >
            <SelectTrigger id="task-project">
              <SelectValue placeholder="Miscellaneous (default)" />
            </SelectTrigger>
            <SelectContent>
              {projects.map(project => (
                <SelectItem key={project.id} value={project.id}>
                  <span className="flex w-full min-w-0 items-center gap-2">
                    <CollectionIcon
                      name={project.icon || (project.isDefault ? 'Inbox' : 'FolderBookmark')}
                      className="h-3.5 w-3.5 shrink-0"
                      style={{ color: project.color }}
                    />
                    <span className="min-w-0 flex-1 truncate">{project.name}</span>
                    {project.isDefault && (
                      <span className="shrink-0 text-[11px] text-muted-foreground">Default</span>
                    )}
                  </span>
                </SelectItem>
              ))}
              {vaultActions && (
                <>
                  {projects.length > 0 && <SelectSeparator />}
                  <SelectItem value="__new__" className="font-medium text-foreground">
                    <span className="flex items-center gap-2">
                      <FolderBookmark className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                      <span>New project</span>
                    </span>
                  </SelectItem>
                </>
              )}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="task-source-link">Source link</Label>
          <Select
            value={linkId}
            onValueChange={v => {
              if (v === '__new__') {
                vaultActions?.openQuickCaptureAndSelect(newLinkId => {
                  if (newLinkId) setLinkId(newLinkId);
                });
                return;
              }
              setLinkId(v === 'none' ? '' : v);
            }}
          >
            <SelectTrigger id="task-source-link">
              <SelectValue placeholder="Select a saved link or add one..." />
            </SelectTrigger>
            <SelectContent>
              {linkId && <SelectItem value="none">Standalone task (no link)</SelectItem>}
              {links.length === 0 ? (
                <div className="py-1.5 pl-8 pr-2.5 text-xs text-muted-foreground">
                  No saved links yet
                </div>
              ) : (
                links.map(item => (
                  <SelectItem key={item.id} value={item.id}>
                    <span className="flex w-full min-w-0 items-center gap-2">
                      <SourceTypeIcon
                        sourceType={item.sourceType}
                        className="h-3.5 w-3.5 shrink-0 text-muted-foreground"
                      />
                      <span className="min-w-0 flex-1 truncate">
                        {getLinkDisplayTitle(item.title, item.url)}
                      </span>
                      <span className="max-w-[40%] shrink-0 truncate text-muted-foreground">
                        · {getPlatformLabel(item.platform, item.url)} · {item.collectionName}
                        {item.collections && item.collections.length > 1
                          ? ` +${item.collections.length - 1}`
                          : ''}
                      </span>
                    </span>
                  </SelectItem>
                ))
              )}
              {vaultActions && (
                <>
                  {(links.length > 0 || Boolean(linkId)) && <SelectSeparator />}
                  <SelectItem value="__new__" className="font-medium text-foreground">
                    <span className="flex items-center gap-2">
                      <CircleFadingPlus className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                      <span>New link</span>
                    </span>
                  </SelectItem>
                </>
              )}
            </SelectContent>
          </Select>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_1fr_1.35fr]">
          <div className="space-y-1.5">
            <Label htmlFor="task-status">Status</Label>
            <Select value={status} onValueChange={v => setStatus(v as TaskStatus)}>
              <SelectTrigger id="task-status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todo">Todo</SelectItem>
                <SelectItem value="in_progress">In Progress</SelectItem>
                <SelectItem value="done">Done</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="task-priority">Priority</Label>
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
