'use client';

import * as React from 'react';
import { toast } from '@/components/ui/toast';
import { useTaskMutations } from '@/hooks/api/use-vault';
import { isAutoTaskStatus } from '@/lib/utils/status';
import type { Task, TaskPriority, TaskStatus } from '@/types';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

export function taskStatusLabel(status: TaskStatus): string {
  if (status === 'not_started') return 'Not Started';
  if (status === 'in_progress') return 'In Progress';
  if (status === 'at_risk') return 'At Risk';
  if (status === 'done') return 'Done';
  return 'Todo';
}

export function useOptimisticTaskList(serverTasks: Task[]) {
  const { updateTask, updateTaskStatus, deleteTask } = useTaskMutations();
  const [overrides, setOverrides] = React.useState<{
    base: Task[];
    patches: Record<string, Partial<Task>>;
    deletedIds: string[];
  }>({ base: serverTasks, patches: {}, deletedIds: [] });

  const [deletingTask, setDeletingTask] = React.useState<Task | null>(null);
  const [deleting, setDeleting] = React.useState(false);

  const tasks = React.useMemo(() => {
    const activePatches = overrides.base === serverTasks ? overrides.patches : {};
    const activeDeleted = overrides.base === serverTasks ? overrides.deletedIds : [];
    const deletedSet = new Set(activeDeleted);

    return serverTasks
      .filter(t => !deletedSet.has(t.id))
      .map(t => (activePatches[t.id] ? { ...t, ...activePatches[t.id] } : t));
  }, [serverTasks, overrides]);

  const handleStatusChange = async (task: Task, nextStatus: TaskStatus) => {
    if (task.status === nextStatus) return;
    if (isAutoTaskStatus(nextStatus)) {
      toast.info('At Risk and Not Started are managed automatically based on start and due dates.');
      return;
    }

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
      toast.success(`Moved to ${taskStatusLabel(nextStatus)}`);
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

  return {
    tasks,
    deletingTask,
    setDeletingTask,
    deleting,
    handleStatusChange,
    handlePriorityChange,
    handleDeleteTask,
  };
}

export function DeleteTaskDialog({
  task,
  deleting,
  onCancel,
  onConfirm,
}: {
  task: Task | null;
  deleting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Dialog open={Boolean(task)} onOpenChange={open => !open && onCancel()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Delete task?</DialogTitle>
          <DialogDescription>Delete &ldquo;{task?.title}&rdquo; permanently?</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="button" variant="destructive" onClick={onConfirm} disabled={deleting}>
            {deleting ? 'Deleting...' : 'Delete'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
