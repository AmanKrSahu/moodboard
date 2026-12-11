'use client';

import * as React from 'react';
import Link from 'next/link';
import { formatDistanceToNow } from 'date-fns';
import {
  ArrowUpRight,
  CircleFadingPlus,
  CircleCheck,
  Ellipsis,
  Heart,
  LibraryBig,
  NotebookPen,
  Pin,
  SquarePen,
  Trash2,
} from 'lucide-react';
import { toast } from '@/components/ui/toast';
import { useLinkMutations } from '@/hooks/api/use-vault';
import { CollectionIcon } from '@/components/collections/collection-icon';
import { getLinkDisplayTitle, getPlatformLabel } from '@/lib/utils/source';
import { useVaultActions } from '@/components/vault/vault-action-context';
import type { Collection, SavedLink } from '@/types';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { LinkThumbnail } from '@/components/links/link-thumbnail';
import { SourceBadge } from '@/components/links/source-badge';

function stripMarkdownPreview(notes: string | null | undefined): string {
  if (!notes) return '';
  return notes
    .replace(/^#{1,3}\s+/gm, '')
    .replace(/[*_`>]/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function TaskStatusSummary({ link }: { link: SavedLink }) {
  if (link.tasks.length === 0) return null;

  const todoCount = link.tasks.filter(t => t.status === 'todo').length;
  const inProgressCount = link.tasks.filter(t => t.status === 'in_progress').length;
  const doneCount = link.tasks.filter(t => t.status === 'done').length;

  return (
    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
      {inProgressCount > 0 && (
        <Badge variant="default" className="text-[11px] px-1.5 py-0">
          {inProgressCount} in progress
        </Badge>
      )}
      {todoCount > 0 && (
        <Badge variant="warning" className="text-[11px] px-1.5 py-0">
          {todoCount} todo
        </Badge>
      )}
      {doneCount > 0 && (
        <Badge variant="success" className="text-[11px] px-1.5 py-0">
          <CircleCheck className="h-3 w-3" />
          {doneCount} done
        </Badge>
      )}
    </div>
  );
}

export function LinkCard({
  link,
  collections,
  viewMode = 'grid',
}: {
  link: SavedLink;
  collections: Collection[];
  viewMode?: 'grid' | 'list';
}) {
  const { openEditLink, openEditNotes, openCreateTask, openCreateCollectionAndSelect } =
    useVaultActions();
  const { toggleFavoriteLink, togglePinLink, moveLinkCollection, deleteLink } = useLinkMutations();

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

  const [moveOpen, setMoveOpen] = React.useState(false);
  const [targetCollectionId, setTargetCollectionId] = React.useState(link.collectionId);
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [busy, setBusy] = React.useState(false);

  const displayTitle = getLinkDisplayTitle(link.title, link.url);
  const platformName = getPlatformLabel(link.platform, link.url);
  const notesPreview = stripMarkdownPreview(link.notes);
  const savedAgo = formatDistanceToNow(new Date(link.createdAt), {
    addSuffix: true,
  });

  const handleToggleFavorite = async () => {
    const next = !optimisticFav;
    setFavOverride({ forProp: link.isFavorite, value: next });
    try {
      await toggleFavoriteLink(link.id);
      toast.success(next ? 'Added to Favorites' : 'Removed from Favorites');
    } catch (error) {
      setFavOverride(null);
      toast.error(error instanceof Error ? error.message : 'Could not update favorite.');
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
      toast.error(error instanceof Error ? error.message : 'Could not update pin status.');
    }
  };

  const handleMoveCollection = async () => {
    if (!targetCollectionId || targetCollectionId === link.collectionId) {
      setMoveOpen(false);
      return;
    }
    setBusy(true);
    try {
      await moveLinkCollection(link.id, targetCollectionId);
      toast.success('Moved to collection');
      setMoveOpen(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to move link.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    setBusy(true);
    try {
      await deleteLink(link.id);
      toast.success('Link deleted');
      setDeleteOpen(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to delete link.');
    } finally {
      setBusy(false);
    }
  };

  const actionMenu = (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="h-7 w-7 shrink-0"
          aria-label={`Actions for ${displayTitle}`}
        >
          <Ellipsis className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>Actions</DropdownMenuLabel>
        <DropdownMenuItem asChild>
          <a href={link.url} target="_blank" rel="noopener noreferrer">
            <ArrowUpRight className="h-4 w-4" />
            Open on {platformName}
          </a>
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => openEditNotes(link)}>
          <NotebookPen className="h-4 w-4" />
          {link.notes ? 'Edit notes' : 'Add notes'}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => openCreateTask({ defaultLinkId: link.id })}>
          <CircleFadingPlus className="h-4 w-4" />
          Create task
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => openEditLink(link)}>
          <SquarePen className="h-4 w-4" />
          Edit details
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={() => {
            setTargetCollectionId(link.collectionId);
            setMoveOpen(true);
          }}
        >
          <LibraryBig className="h-4 w-4" />
          Move collection
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={handleTogglePin}>
          <Pin className={cn('h-4 w-4', optimisticPin && 'fill-amber-500 text-amber-500')} />
          {optimisticPin ? 'Unpin from collection' : 'Pin in collection'}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={handleToggleFavorite}>
          <Heart className={cn('h-4 w-4', optimisticFav && 'fill-rose-500 text-rose-500')} />
          {optimisticFav ? 'Remove from Favorites' : 'Add to Favorites'}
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
  );

  const dialogs = (
    <>
      <Dialog open={moveOpen} onOpenChange={setMoveOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Move link</DialogTitle>
            <DialogDescription className="truncate">{displayTitle}</DialogDescription>
          </DialogHeader>
          <Select
            value={targetCollectionId}
            onValueChange={val => {
              if (val === '__new__') {
                openCreateCollectionAndSelect(newId => {
                  if (newId) setTargetCollectionId(newId);
                });
                return;
              }
              setTargetCollectionId(val);
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="Choose collection" />
            </SelectTrigger>
            <SelectContent>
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
              {collections.length > 0 && <SelectSeparator />}
              <SelectItem value="__new__" className="font-medium text-foreground">
                <span className="flex items-center gap-2">
                  <LibraryBig className="h-3.5 w-3.5 shrink-0" />
                  <span>New collection</span>
                </span>
              </SelectItem>
            </SelectContent>
          </Select>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setMoveOpen(false)}>
              Cancel
            </Button>
            <Button type="button" onClick={handleMoveCollection} disabled={busy}>
              {busy ? 'Moving...' : 'Move'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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
            <Button type="button" variant="destructive" onClick={handleDelete} disabled={busy}>
              {busy ? 'Deleting...' : 'Delete'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );

  if (viewMode === 'list') {
    return (
      <>
        <article className="flex flex-col gap-3 rounded-xl border border-border bg-card p-3.5 transition-colors hover:border-foreground/25 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <Link href={`/library/${link.id}`} className="shrink-0">
              <LinkThumbnail
                thumbnailUrl={link.thumbnailUrl}
                title={displayTitle}
                sourceType={link.sourceType}
                platform={link.platform}
                sourceName={link.sourceName}
                sourceIcon={link.sourceIcon}
                sourceColor={link.sourceColor}
                url={link.url}
                compact
                className="h-16 w-16 rounded-lg border border-border"
              />
            </Link>

            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={`/library/${link.id}`}
                  className="text-[15px] font-semibold tracking-tight text-foreground hover:opacity-75 truncate max-w-full"
                >
                  {displayTitle}
                </Link>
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
                  className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted px-2.5 py-0.5 text-[11px] font-medium text-foreground hover:opacity-80"
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: link.collectionColor }}
                  />
                  {link.collectionName}
                </Link>
                {optimisticPin && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[10px] font-medium text-amber-700 dark:text-amber-300">
                    <Pin className="h-2.5 w-2.5 fill-current" />
                    Pinned
                  </span>
                )}
              </div>

              {notesPreview ? (
                <p className="line-clamp-1 text-xs text-muted-foreground">{notesPreview}</p>
              ) : (
                <p className="truncate font-mono text-[11px] text-muted-foreground">{link.url}</p>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <span className="text-[11px] text-muted-foreground tabular-nums">
                  Saved {savedAgo}
                </span>
                {link.tags.slice(0, 3).map(tag => (
                  <span
                    key={tag.id}
                    className="rounded-full bg-secondary px-2 py-0.5 text-[11px] text-secondary-foreground"
                  >
                    #{tag.name}
                  </span>
                ))}
                {link.tags.length > 3 && (
                  <span className="text-[11px] text-muted-foreground">+{link.tags.length - 3}</span>
                )}
                <TaskStatusSummary link={link} />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-1 shrink-0">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={handleTogglePin}
              aria-label={optimisticPin ? 'Unpin from collection' : 'Pin in collection'}
              title={optimisticPin ? 'Unpin from collection' : 'Pin to top of collection'}
            >
              <Pin
                className={cn(
                  'h-4 w-4',
                  optimisticPin ? 'fill-amber-500 text-amber-500' : 'text-muted-foreground'
                )}
              />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={handleToggleFavorite}
              aria-label={optimisticFav ? 'Remove from Favorites' : 'Add to Favorites'}
              title={optimisticFav ? 'Remove from Favorites' : 'Add to Favorites'}
            >
              <Heart
                className={cn(
                  'h-4 w-4',
                  optimisticFav ? 'fill-rose-500 text-rose-500' : 'text-muted-foreground'
                )}
              />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={() => openEditNotes(link)}
              aria-label="Edit notes"
              title="Add or edit notes"
            >
              <NotebookPen className="h-4 w-4 text-muted-foreground" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={() => openCreateTask({ defaultLinkId: link.id })}
              aria-label="Create task from link"
              title="Create task"
            >
              <CircleFadingPlus className="h-4 w-4 text-muted-foreground" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              asChild
              className="h-8 px-2.5 text-xs"
            >
              <a href={link.url} target="_blank" rel="noopener noreferrer">
                <ArrowUpRight className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Open</span>
              </a>
            </Button>
            {actionMenu}
          </div>
        </article>
        {dialogs}
      </>
    );
  }

  return (
    <>
      <article className="group flex flex-col overflow-hidden rounded-xl border border-border bg-card transition-colors hover:border-foreground/25">
        <div className="relative">
          <Link href={`/library/${link.id}`} className="block">
            <LinkThumbnail
              thumbnailUrl={link.thumbnailUrl}
              title={displayTitle}
              sourceType={link.sourceType}
              platform={link.platform}
              sourceName={link.sourceName}
              sourceIcon={link.sourceIcon}
              sourceColor={link.sourceColor}
              url={link.url}
              className="aspect-[16/10] w-full border-b border-border"
            />
          </Link>

          <div className="absolute right-2.5 top-2.5 flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleTogglePin}
              aria-label={optimisticPin ? 'Unpin from collection' : 'Pin in collection'}
              title={optimisticPin ? 'Pinned in collection' : 'Pin to top of collection'}
              className={cn(
                'flex h-8 w-8 items-center justify-center rounded-full border shadow-xs backdrop-blur-sm transition-all active:scale-95 hover:scale-105 cursor-pointer',
                optimisticPin
                  ? 'border-amber-500/40 bg-amber-50/95 text-amber-600 dark:bg-amber-950/80 dark:text-amber-400'
                  : 'border-border bg-card/90 text-muted-foreground opacity-0 group-hover:opacity-100 focus-visible:opacity-100'
              )}
            >
              <Pin className={cn('h-3.5 w-3.5', optimisticPin && 'fill-current')} />
            </button>
            <button
              type="button"
              onClick={handleToggleFavorite}
              aria-label={optimisticFav ? 'Remove from Favorites' : 'Add to Favorites'}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-border bg-card/90 shadow-xs backdrop-blur-sm transition-transform active:scale-95 hover:scale-105 cursor-pointer"
            >
              <Heart
                className={cn(
                  'h-4 w-4',
                  optimisticFav ? 'fill-rose-500 text-rose-500' : 'text-muted-foreground'
                )}
              />
            </button>
          </div>

          <Link
            href={`/collections/${link.collectionId}`}
            className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1.5 rounded-full border border-border bg-card/92 px-2.5 py-0.5 text-[11px] font-medium text-foreground backdrop-blur-sm shadow-2xs"
          >
            <span
              className="h-2 w-2 rounded-full shrink-0"
              style={{ backgroundColor: link.collectionColor }}
            />
            <span className="truncate max-w-[140px]">{link.collectionName}</span>
          </Link>

          <SourceBadge
            sourceName={link.sourceName}
            sourceIcon={link.sourceIcon}
            sourceColor={link.sourceColor}
            platform={link.platform}
            sourceType={link.sourceType}
            url={link.url}
            className="absolute bottom-2.5 right-2.5 bg-card/92 backdrop-blur-sm shadow-2xs"
          />
        </div>

        <div className="flex flex-1 flex-col p-4 space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <Link
              href={`/library/${link.id}`}
              className="text-[15px] font-semibold leading-snug tracking-tight text-foreground hover:opacity-75 line-clamp-2"
            >
              {displayTitle}
            </Link>
            {actionMenu}
          </div>

          {notesPreview ? (
            <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
              {notesPreview}
            </p>
          ) : (
            <p className="text-xs italic text-muted-foreground/80">No personal notes yet</p>
          )}

          {link.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {link.tags.slice(0, 4).map(tag => (
                <span
                  key={tag.id}
                  className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-medium text-secondary-foreground"
                >
                  #{tag.name}
                </span>
              ))}
              {link.tags.length > 4 && (
                <span className="text-[11px] text-muted-foreground">+{link.tags.length - 4}</span>
              )}
            </div>
          )}

          <TaskStatusSummary link={link} />

          <div className="mt-auto flex items-center justify-between gap-2 border-t border-border pt-3">
            <span className="text-[11px] text-muted-foreground tabular-nums">{savedAgo}</span>

            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => openEditNotes(link)}
                className="h-7 px-2 text-xs"
              >
                <NotebookPen className="h-3.5 w-3.5" />
                Notes
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => openCreateTask({ defaultLinkId: link.id })}
                className="h-7 px-2 text-xs"
              >
                <CircleFadingPlus className="h-3.5 w-3.5" />
                Task
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                asChild
                className="h-7 px-2 text-xs"
              >
                <a href={link.url} target="_blank" rel="noopener noreferrer">
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </a>
              </Button>
            </div>
          </div>
        </div>
      </article>
      {dialogs}
    </>
  );
}
