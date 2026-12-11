'use client';

import * as React from 'react';
import { CircleFadingPlus, Loader2 } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from '@/components/ui/toast';
import { useTaskMutations } from '@/hooks/api/use-vault';
import {
  useOptionalVaultActions,
  type LinkSummaryOption,
} from '@/components/vault/vault-action-context';
import { getLinkDisplayTitle, getPlatformLabel } from '@/lib/utils/source';
import type { Task, TaskPriority, TaskStatus } from '@/types';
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
  editingTask,
  defaultLinkId,
  defaultStatus,
}: {
  onClose: () => void;
  links: LinkSummaryOption[];
  editingTask?: Task | null;
  defaultLinkId?: string | null;
  defaultStatus: TaskStatus;
}) {
  const { createTask, updateTask } = useTaskMutations();
  const vaultActions = useOptionalVaultActions();
  const isEditing = Boolean(editingTask);

  const [title, setTitle] = React.useState(editingTask?.title ?? '');
  const [description, setDescription] = React.useState(editingTask?.description ?? '');
  const [linkId, setLinkId] = React.useState<string>(
    editingTask ? (editingTask.linkId ?? '') : (defaultLinkId ?? '')
  );
  const [status, setStatus] = React.useState<TaskStatus>(editingTask?.status ?? defaultStatus);
  const [priority, setPriority] = React.useState<TaskPriority>(editingTask?.priority ?? 'medium');
  const [dueDate, setDueDate] = React.useState<Date | undefined>(() =>
    parseDateValue(editingTask?.dueDate)
  );
  const [submitting, setSubmitting] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      toast.error('Task title is required.');
      return;
    }

    setSubmitting(true);
    try {
      const resolvedLinkId = linkId ? linkId : null;
      const resolvedDueDate = dueDate ? `${format(dueDate, 'yyyy-MM-dd')}T12:00:00.000Z` : null;

      if (isEditing && editingTask) {
        await updateTask({
          id: editingTask.id,
          title,
          description,
          linkId: resolvedLinkId,
          status,
          priority,
          dueDate: resolvedDueDate,
        });
      } else {
        await createTask({
          title,
          description,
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
            className="min-h-[80px]"
          />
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
  editingTask,
  defaultLinkId,
  defaultStatus = 'todo',
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  links: LinkSummaryOption[];
  editingTask?: Task | null;
  defaultLinkId?: string | null;
  defaultStatus?: TaskStatus;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        {open ? (
          <TaskFormModalInner
            key={`${editingTask?.id ?? 'new'}-${defaultLinkId ?? 'none'}-${defaultStatus}`}
            onClose={() => onOpenChange(false)}
            links={links}
            editingTask={editingTask}
            defaultLinkId={defaultLinkId}
            defaultStatus={defaultStatus}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
