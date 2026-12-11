'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { format } from 'date-fns';
import {
  ArrowLeft,
  ArrowUpRight,
  CircleFadingPlus,
  CalendarDays,
  CircleCheck,
  CircleDashed,
  Heart,
  Loader2,
  Pin,
  Save,
  SquarePen,
  Timer,
  Trash2,
} from 'lucide-react';
import { toast } from '@/components/ui/toast';
import { useLinkMutations, useTaskMutations } from '@/hooks/api/use-vault';
import { getLinkDisplayTitle, getPlatformLabel } from '@/lib/utils/source';
import { useVaultActions } from '@/components/vault/vault-action-context';
import type { SavedLink, Task, TaskStatus } from '@/types';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { MarkdownNotesEditor } from '@/components/links/markdown-notes';
import { LinkThumbnail } from '@/components/links/link-thumbnail';
import { SourceBadge } from '@/components/links/source-badge';

export function LinkDetailClient({ link, linkedTasks }: { link: SavedLink; linkedTasks: Task[] }) {
  const router = useRouter();
  const { openEditLink, openCreateTask, openEditTask } = useVaultActions();
  const { updateLinkNotes, toggleFavoriteLink, togglePinLink, deleteLink } = useLinkMutations();
  const { updateTaskStatus } = useTaskMutations();

  const [notesState, setNotesState] = React.useState<{
    base: string;
    value: string;
  }>({ base: link.notes ?? '', value: link.notes ?? '' });
  const notes = notesState.base === (link.notes ?? '') ? notesState.value : (link.notes ?? '');
  const setNotes = (next: string) => setNotesState({ base: link.notes ?? '', value: next });

  const [savingNotes, setSavingNotes] = React.useState(false);
  const [favOverride, setFavOverride] = React.useState<{
    forProp: boolean;
    value: boolean;
  } | null>(null);
  const optimisticFav =
    favOverride && favOverride.forProp === link.isFavorite ? favOverride.value : link.isFavorite;
  const [pinOverride, setPinOverride] = React.useState<{
    forProp: boolean;
    value: boolean;
  } | null>(null);
  const optimisticPin =
    pinOverride && pinOverride.forProp === link.isPinned ? pinOverride.value : link.isPinned;
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);

  const notesDirty = notes !== (link.notes ?? '');
  const displayTitle = getLinkDisplayTitle(link.title, link.url);
  const platformName = getPlatformLabel(link.platform, link.url);

  const handleSaveNotes = async () => {
    setSavingNotes(true);
    try {
      await updateLinkNotes(link.id, notes);
      toast.success('Notes saved');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to save notes.');
    } finally {
      setSavingNotes(false);
    }
  };

  const handleToggleFav = async () => {
    const next = !optimisticFav;
    setFavOverride({ forProp: link.isFavorite, value: next });
    try {
      await toggleFavoriteLink(link.id);
      toast.success(next ? 'Added to Favorites' : 'Removed from Favorites');
    } catch (error) {
      setFavOverride(null);
      toast.error(error instanceof Error ? error.message : 'Failed to update favorite.');
    }
  };

  const handleTogglePin = async () => {
    const next = !optimisticPin;
    setPinOverride({ forProp: link.isPinned, value: next });
    try {
      await togglePinLink(link.id);
      toast.success(next ? 'Pinned to top of collection' : 'Unpinned from collection');
    } catch (error) {
      setPinOverride(null);
      toast.error(error instanceof Error ? error.message : 'Failed to update pin status.');
    }
  };

  const handleTaskStatusChange = async (taskId: string, status: TaskStatus) => {
    try {
      await updateTaskStatus(taskId, status);
      toast.success(status === 'done' ? 'Task marked complete' : 'Task status updated');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not update task.');
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await deleteLink(link.id);
      toast.success('Link deleted');
      router.push('/library');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to delete link.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/library">
            <ArrowLeft className="h-4 w-4" />
            Back to Library
          </Link>
        </Button>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={handleTogglePin}>
            <Pin className={cn('h-4 w-4', optimisticPin && 'fill-amber-500 text-amber-500')} />
            {optimisticPin ? 'Pinned' : 'Pin'}
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={handleToggleFav}>
            <Heart className={cn('h-4 w-4', optimisticFav && 'fill-rose-500 text-rose-500')} />
            {optimisticFav ? 'Favorited' : 'Favorite'}
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => openEditLink(link)}>
            <SquarePen className="h-4 w-4" />
            Edit
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setDeleteOpen(true)}
            className="text-red-600 hover:text-red-700 dark:text-red-400"
          >
            <Trash2 className="h-4 w-4" />
            Delete
          </Button>
          <Button size="sm" asChild>
            <a href={link.url} target="_blank" rel="noopener noreferrer">
              <ArrowUpRight className="h-4 w-4" />
              Open on {platformName}
            </a>
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="min-w-0 space-y-6 lg:col-span-2">
          <Card className="overflow-hidden">
            <div className="grid sm:grid-cols-[220px_1fr]">
              <LinkThumbnail
                thumbnailUrl={link.thumbnailUrl}
                title={displayTitle}
                sourceType={link.sourceType}
                platform={link.platform}
                sourceName={link.sourceName}
                sourceIcon={link.sourceIcon}
                sourceColor={link.sourceColor}
                url={link.url}
                className="aspect-video sm:aspect-auto sm:h-full border-b sm:border-b-0 sm:border-r border-border"
              />
              <div className="p-5 space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <SourceBadge
                    sourceName={link.sourceName}
                    sourceIcon={link.sourceIcon}
                    sourceColor={link.sourceColor}
                    platform={link.platform}
                    sourceType={link.sourceType}
                    url={link.url}
                  />
                  <Link
                    href={`/collections/${link.collectionId}`}
                    className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted px-2.5 py-0.5 text-xs font-medium"
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: link.collectionColor }}
                    />
                    {link.collectionName}
                  </Link>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    Saved {format(new Date(link.createdAt), 'MMM d, yyyy')}
                  </span>
                </div>

                <h1 className="text-lg font-semibold tracking-tight">{displayTitle}</h1>

                <a
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block truncate font-mono text-xs text-foreground underline-offset-4 hover:underline"
                >
                  {link.url}
                </a>

                {link.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {link.tags.map(tag => (
                      <Badge key={tag.id} variant="secondary">
                        #{tag.name}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
              <div>
                <CardTitle>Notes</CardTitle>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Saved in Markdown independently of the external source.
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                onClick={handleSaveNotes}
                disabled={savingNotes || !notesDirty}
              >
                {savingNotes ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="h-3.5 w-3.5" />
                    {notesDirty ? 'Save' : 'Saved'}
                  </>
                )}
              </Button>
            </CardHeader>
            <CardContent>
              <MarkdownNotesEditor
                value={notes}
                onChange={setNotes}
                minHeightClass="min-h-[240px]"
              />
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
              <div>
                <CardTitle>Tasks</CardTitle>
                <p className="mt-0.5 text-xs text-muted-foreground">Tasks linked to this item.</p>
              </div>
              <Button
                type="button"
                size="sm"
                onClick={() => openCreateTask({ defaultLinkId: link.id })}
              >
                <CircleFadingPlus className="h-3.5 w-3.5" />
                Add task
              </Button>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {linkedTasks.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border p-5 text-center">
                  <p className="text-xs text-muted-foreground">No tasks linked yet.</p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="mt-3"
                    onClick={() => openCreateTask({ defaultLinkId: link.id })}
                  >
                    <CircleFadingPlus className="h-3.5 w-3.5" />
                    Add task
                  </Button>
                </div>
              ) : (
                linkedTasks.map(task => {
                  const nextStatus: TaskStatus = task.status === 'done' ? 'todo' : 'done';
                  return (
                    <div
                      key={task.id}
                      className="rounded-lg border border-border bg-background p-3 space-y-2"
                    >
                      <div className="flex items-start gap-2.5">
                        <button
                          type="button"
                          onClick={() => handleTaskStatusChange(task.id, nextStatus)}
                          aria-label={
                            task.status === 'done' ? 'Mark task as todo' : 'Mark task as done'
                          }
                          className="mt-0.5 text-muted-foreground hover:text-foreground cursor-pointer"
                        >
                          {task.status === 'done' ? (
                            <CircleCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                          ) : task.status === 'in_progress' ? (
                            <Timer className="h-4 w-4 text-foreground" />
                          ) : (
                            <CircleDashed className="h-4 w-4" />
                          )}
                        </button>
                        <div className="min-w-0 flex-1">
                          <button
                            type="button"
                            onClick={() => openEditTask(task)}
                            className={cn(
                              'text-left text-xs font-medium hover:opacity-75 cursor-pointer',
                              task.status === 'done' && 'line-through text-muted-foreground'
                            )}
                          >
                            {task.title}
                          </button>
                          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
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
                              <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground tabular-nums">
                                <CalendarDays className="h-3 w-3" />
                                {format(new Date(task.dueDate), 'MMM d')}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete link?</DialogTitle>
            <DialogDescription>
              This deletes the link and its notes. Linked tasks will stay.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDeleteOpen(false)}>
              Cancel
            </Button>
            <Button type="button" variant="destructive" onClick={handleDelete} disabled={deleting}>
              {deleting ? 'Deleting...' : 'Delete'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
