'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { format } from 'date-fns';
import { formatDateRange } from '@/lib/utils/task';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  CircleFadingPlus,
  CalendarClock,
  CalendarDays,
  CircleCheck,
  CircleDashed,
  Ellipsis,
  Heart,
  Loader2,
  MessageCircle,
  Pin,
  Save,
  SquarePen,
  Timer,
  Trash2,
} from 'lucide-react';
import { toast } from '@/components/ui/toast';
import { useLinkMutations, useTaskMutations } from '@/hooks/api/use-vault';
import { getLinkDisplayTitle, getPlatformLabel, parseSocialDescription } from '@/lib/utils/source';
import { resolveVideoPlayAction, type VideoPlayAction } from '@/lib/utils/video-embed';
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { MarkdownNotesEditor } from '@/components/links/markdown-notes';
import { LinkThumbnail, ThumbnailPlayButton } from '@/components/links/link-thumbnail';
import { CollectionIcon } from '@/components/collections/collection-icon';

function LinkMediaCard({
  link,
  displayTitle,
  platformName,
  videoAction,
  onPlayVideo,
}: {
  link: SavedLink;
  displayTitle: string;
  platformName: string;
  videoAction: VideoPlayAction | null;
  onPlayVideo?: (link: SavedLink) => void;
}) {
  const [failedThumbUrl, setFailedThumbUrl] = React.useState<string | null>(null);
  const hasThumbnail = Boolean(link.thumbnailUrl) && failedThumbUrl !== link.thumbnailUrl;

  return (
    <div
      className="relative mx-auto aspect-4/5 w-full overflow-hidden rounded-2xl border border-border/70 bg-black shadow-xs sm:max-w-65 lg:mx-0 lg:max-w-none"
      style={{ aspectRatio: '4 / 5' }}
    >
      <LinkThumbnail
        linkId={link.id}
        thumbnailUrl={link.thumbnailUrl}
        title={displayTitle}
        sourceType={link.sourceType}
        platform={link.platform}
        sourceName={link.sourceName}
        sourceIcon={link.sourceIcon}
        sourceColor={link.sourceColor}
        url={link.url}
        onUnavailable={() => setFailedThumbUrl(link.thumbnailUrl ?? null)}
        className="h-full w-full"
      />

      <div className="absolute left-3 top-3 z-10 flex items-center gap-1.5">
        <span
          className={cn(
            'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium backdrop-blur-md',
            hasThumbnail
              ? 'border-white/20 bg-black/55 text-white'
              : 'border-border bg-card/90 text-foreground'
          )}
        >
          {link.sourceIcon ? (
            <CollectionIcon
              name={link.sourceIcon}
              className="h-3.5 w-3.5 shrink-0"
              style={link.sourceColor ? { color: link.sourceColor } : undefined}
            />
          ) : null}
          <span>{platformName}</span>
        </span>
      </div>

      <a
        href={link.url}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Open ${displayTitle} on ${platformName}`}
        title={`Open on ${platformName}`}
        className={cn(
          'absolute right-3 top-3 z-10 inline-flex h-8 w-8 items-center justify-center rounded-full border shadow-xs backdrop-blur-md transition-all hover:scale-105',
          hasThumbnail
            ? 'border-white/20 bg-black/55 text-white hover:bg-black/80'
            : 'border-border bg-card/90 text-foreground hover:bg-muted'
        )}
      >
        <ArrowUpRight className="h-3.5 w-3.5" />
      </a>

      {videoAction && (videoAction.mode === 'external' || onPlayVideo) && (
        <ThumbnailPlayButton
          title={displayTitle}
          hasThumbnail={hasThumbnail}
          href={videoAction.mode === 'external' ? link.url : undefined}
          providerLabel={videoAction.mode === 'external' ? videoAction.providerLabel : undefined}
          onClick={
            videoAction.mode === 'inline' && onPlayVideo ? () => onPlayVideo(link) : undefined
          }
        />
      )}
    </div>
  );
}

function normalizeComparableText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function LinkDetailsCard({ link, displayTitle }: { link: SavedLink; displayTitle: string }) {
  const social = React.useMemo(() => parseSocialDescription(link.description), [link.description]);
  const rawDescription = social ? social.caption : link.description?.trim() || null;
  const descriptionText = React.useMemo(() => {
    if (!rawDescription) return null;
    const normTitle = normalizeComparableText(displayTitle);
    const normDesc = normalizeComparableText(rawDescription);
    if (!normDesc || (normTitle && normTitle.includes(normDesc))) {
      return null;
    }
    return rawDescription;
  }, [displayTitle, rawDescription]);

  const hasEngagement = Boolean(social?.likes || social?.comments);
  const linkCollections =
    link.collections && link.collections.length > 0
      ? link.collections
      : [
          {
            id: link.collectionId,
            name: link.collectionName,
            color: link.collectionColor,
            icon: link.collectionIcon,
          },
        ];

  return (
    <Card className="rounded-2xl border-border/70">
      <CardContent className="space-y-3.5 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-1.5">
            {linkCollections.map(col => (
              <Link
                key={col.id}
                href={`/collections/${col.id}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-border/80 bg-secondary/40 px-2 py-0.5 font-medium text-muted-foreground transition-colors hover:border-foreground/25 hover:text-foreground"
              >
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: col.color }}
                />
                <span>{col.name}</span>
              </Link>
            ))}
          </div>
          <span className="text-muted-foreground/80 tabular-nums">
            Saved {format(new Date(link.createdAt), 'MMM d, yyyy')}
          </span>
        </div>

        <div className="space-y-1.5">
          <h1 className="text-[15px] font-semibold leading-snug tracking-tight text-foreground">
            {displayTitle}
          </h1>

          {(social?.author || social?.postedAt) && (
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-muted-foreground">
              {social.author && (
                <span className="font-medium text-foreground/85 whitespace-nowrap">
                  {social.author}
                </span>
              )}
              {social.author && social.postedAt && <span aria-hidden="true">·</span>}
              {social.postedAt && (
                <span className="whitespace-nowrap">Posted {social.postedAt}</span>
              )}
            </div>
          )}
        </div>

        {descriptionText && (
          <p className="text-xs leading-relaxed text-muted-foreground">{descriptionText}</p>
        )}

        {(hasEngagement || link.tags.length > 0) && (
          <div className="space-y-3 border-t border-border/60 pt-3">
            {hasEngagement && (
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-muted-foreground">
                {social?.likes && (
                  <span className="inline-flex items-center gap-1.5">
                    <Heart className="h-3.5 w-3.5 text-muted-foreground" />
                    <span className="font-semibold text-foreground tabular-nums">
                      {social.likes}
                    </span>
                    <span>likes</span>
                  </span>
                )}
                {social?.comments && (
                  <span className="inline-flex items-center gap-1.5">
                    <MessageCircle className="h-3.5 w-3.5 text-muted-foreground" />
                    <span className="font-semibold text-foreground tabular-nums">
                      {social.comments}
                    </span>
                    <span>comments</span>
                  </span>
                )}
              </div>
            )}

            {link.tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {link.tags.map(tag => (
                  <Badge key={tag.id} variant="secondary">
                    #{tag.name}
                  </Badge>
                ))}
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function LinkDetailClient({ link, linkedTasks }: { link: SavedLink; linkedTasks: Task[] }) {
  const router = useRouter();
  const { openEditLink, openPlayVideo, openCreateTask, openEditTask } = useVaultActions();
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
  const platformName = link.sourceName?.trim() || getPlatformLabel(link.platform, link.url);
  const videoAction = React.useMemo(
    () => resolveVideoPlayAction(link.url, link.sourceType, platformName),
    [link.url, link.sourceType, platformName]
  );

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
      <div className="flex items-center justify-between gap-2">
        <Button variant="ghost" size="sm" asChild className="px-2 sm:px-3.5">
          <Link href="/library" aria-label="Back to Library">
            <ArrowLeft className="h-4 w-4" />
            <span className="sm:hidden">Back</span>
            <span className="hidden sm:inline">Back to Library</span>
          </Link>
        </Button>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleTogglePin}
            aria-label={optimisticPin ? 'Pinned' : 'Pin'}
            className="w-8 px-0 sm:w-auto sm:px-3.5"
          >
            <Pin className={cn('h-4 w-4', optimisticPin && 'fill-amber-500 text-amber-500')} />
            <span className="hidden sm:inline">{optimisticPin ? 'Pinned' : 'Pin'}</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleToggleFav}
            aria-label={optimisticFav ? 'Favorited' : 'Favorite'}
            className="w-8 px-0 sm:w-auto sm:px-3.5"
          >
            <Heart className={cn('h-4 w-4', optimisticFav && 'fill-rose-500 text-rose-500')} />
            <span className="hidden sm:inline">{optimisticFav ? 'Favorited' : 'Favorite'}</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => openEditLink(link)}
            className="hidden sm:inline-flex"
          >
            <SquarePen className="h-4 w-4" />
            Edit
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setDeleteOpen(true)}
            className="hidden text-red-600 hover:text-red-700 dark:text-red-400 sm:inline-flex"
          >
            <Trash2 className="h-4 w-4" />
            Delete
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                aria-label="More link actions"
                className="sm:hidden"
              >
                <Ellipsis className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => openEditLink(link)}>
                <SquarePen className="h-4 w-4" />
                Edit details
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onSelect={() => setDeleteOpen(true)}
                className="text-red-600 focus:text-red-600 dark:text-red-400 dark:focus:text-red-400"
              >
                <Trash2 className="h-4 w-4" />
                Delete link
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <Button size="sm" asChild className="px-3 sm:px-3.5">
            <a
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Open on ${platformName}`}
            >
              <ArrowUpRight className="h-4 w-4" />
              <span className="sm:hidden">Open</span>
              <span className="hidden sm:inline">Open on {platformName}</span>
            </a>
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[260px_1fr] lg:items-start">
        <div className="lg:sticky lg:top-20">
          <LinkMediaCard
            link={link}
            displayTitle={displayTitle}
            platformName={platformName}
            videoAction={videoAction}
            onPlayVideo={openPlayVideo}
          />
        </div>

        <div className="min-w-0 space-y-6">
          <LinkDetailsCard link={link} displayTitle={displayTitle} />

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
              <MarkdownNotesEditor value={notes} onChange={setNotes} minHeightClass="min-h-60" />
            </CardContent>
          </Card>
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
                  <p className="text-xs font-medium text-muted-foreground">No tasks linked yet.</p>
                  <p className="mt-1 text-[11px] text-muted-foreground/80">
                    Use Add task above to create a follow-up from this link.
                  </p>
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
                          ) : task.status === 'at_risk' ? (
                            <AlertTriangle className="h-4 w-4 text-red-600 dark:text-red-400" />
                          ) : task.status === 'not_started' ? (
                            <CalendarClock className="h-4 w-4 text-slate-500 dark:text-slate-400" />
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
                            {(() => {
                              const label = formatDateRange(task.startDate, task.dueDate);
                              if (!label) return null;
                              return (
                                <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground tabular-nums">
                                  <CalendarDays className="h-3 w-3" />
                                  {label}
                                </span>
                              );
                            })()}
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
