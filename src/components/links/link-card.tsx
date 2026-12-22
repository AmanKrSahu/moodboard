'use client';

import * as React from 'react';
import Link from 'next/link';
import { formatDistanceToNow } from 'date-fns';
import {
  ArrowUpRight,
  Check,
  CircleFadingPlus,
  Ellipsis,
  Heart,
  LibraryBig,
  NotebookPen,
  Pin,
  Play,
  SquarePen,
  Trash2,
} from 'lucide-react';
import { toast } from '@/components/ui/toast';
import { useLinkMutations } from '@/hooks/api/use-vault';
import { CollectionIcon } from '@/components/collections/collection-icon';
import { getLinkDisplayTitle, getPlatformLabel } from '@/lib/utils/source';
import { resolveVideoPlayAction } from '@/lib/utils/video-embed';
import { useVaultActions } from '@/components/vault/vault-action-context';
import type { Collection, SavedLink } from '@/types';
import { cn } from '@/lib/utils';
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
import { LinkThumbnail, ThumbnailPlayButton } from '@/components/links/link-thumbnail';

export function LinkCard({
  link,
  collections,
  viewMode = 'grid',
}: {
  link: SavedLink;
  collections: Collection[];
  viewMode?: 'grid' | 'list';
}) {
  const {
    openEditLink,
    openEditNotes,
    openPlayVideo,
    openCreateTask,
    openCreateCollectionAndSelect,
  } = useVaultActions();
  const { toggleFavoriteLink, togglePinLink, setLinkCollections, deleteLink } = useLinkMutations();

  const linkCollections = React.useMemo(
    () =>
      link.collections && link.collections.length > 0
        ? link.collections
        : [
            {
              id: link.collectionId,
              name: link.collectionName,
              color: link.collectionColor,
              icon: link.collectionIcon,
            },
          ],
    [
      link.collections,
      link.collectionId,
      link.collectionName,
      link.collectionColor,
      link.collectionIcon,
    ]
  );
  const primaryCollection = linkCollections[0];
  const extraCollectionsCount = Math.max(0, linkCollections.length - 1);
  const allCollectionNames = linkCollections.map(c => c.name).join(', ');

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

  const [collectionsOpen, setCollectionsOpen] = React.useState(false);
  const [selectedCollectionIds, setSelectedCollectionIds] = React.useState<string[]>(() =>
    linkCollections.map(c => c.id)
  );
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [failedThumbUrl, setFailedThumbUrl] = React.useState<string | null>(null);

  const displayTitle = getLinkDisplayTitle(link.title, link.url);
  const platformName = getPlatformLabel(link.platform, link.url);
  const videoAction = React.useMemo(
    () => resolveVideoPlayAction(link.url, link.sourceType, platformName),
    [link.url, link.sourceType, platformName]
  );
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

  const toggleSelectedCollection = (id: string) => {
    setSelectedCollectionIds(prev => {
      if (prev.includes(id)) {
        if (prev.length <= 1) return prev;
        return prev.filter(item => item !== id);
      }
      return [...prev, id];
    });
  };

  const handleSaveCollections = async () => {
    if (selectedCollectionIds.length === 0) {
      toast.error('Please keep at least one collection selected.');
      return;
    }
    const currentSet = new Set(linkCollections.map(c => c.id));
    const unchanged =
      currentSet.size === selectedCollectionIds.length &&
      selectedCollectionIds.every(id => currentSet.has(id));
    if (unchanged) {
      setCollectionsOpen(false);
      return;
    }
    setBusy(true);
    try {
      await setLinkCollections(link.id, selectedCollectionIds);
      toast.success('Collections updated');
      setCollectionsOpen(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to update collections.');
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

  const renderActionMenu = (triggerClassName?: string) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className={cn('h-7 w-7 shrink-0', triggerClassName)}
          aria-label={`Actions for ${displayTitle}`}
        >
          <Ellipsis className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>Actions</DropdownMenuLabel>
        {videoAction?.mode === 'inline' && openPlayVideo && (
          <DropdownMenuItem onSelect={() => openPlayVideo(link)}>
            <Play className="h-4 w-4" />
            Play video
          </DropdownMenuItem>
        )}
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
            setSelectedCollectionIds(linkCollections.map(c => c.id));
            setCollectionsOpen(true);
          }}
        >
          <LibraryBig className="h-4 w-4" />
          Manage collections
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
      <Dialog open={collectionsOpen} onOpenChange={setCollectionsOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Manage collections</DialogTitle>
            <DialogDescription className="truncate">{displayTitle}</DialogDescription>
          </DialogHeader>
          <div
            role="listbox"
            aria-multiselectable="true"
            aria-label="Collections"
            className="no-scrollbar max-h-64 space-y-1 overflow-y-auto py-1"
          >
            {collections.map(c => {
              const checked = selectedCollectionIds.includes(c.id);
              const disableUncheck = checked && selectedCollectionIds.length <= 1;
              return (
                <button
                  key={c.id}
                  type="button"
                  role="option"
                  aria-selected={checked}
                  disabled={disableUncheck}
                  onClick={() => toggleSelectedCollection(c.id)}
                  className={cn(
                    'flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors hover:bg-muted/70 disabled:cursor-not-allowed disabled:opacity-60',
                    checked && 'bg-muted/50 font-medium text-foreground'
                  )}
                >
                  <span
                    className={cn(
                      'flex h-4 w-4 shrink-0 items-center justify-center rounded-lg border transition-colors',
                      checked
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-input bg-background'
                    )}
                  >
                    {checked && <Check className="h-3 w-3" />}
                  </span>
                  <CollectionIcon
                    name={c.icon}
                    className="h-3.5 w-3.5 shrink-0"
                    style={{ color: c.color }}
                  />
                  <span className="min-w-0 flex-1 truncate">{c.name}</span>
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() =>
              openCreateCollectionAndSelect(newId => {
                if (newId) {
                  setSelectedCollectionIds(prev => Array.from(new Set([...prev, newId])));
                }
              })
            }
            className="flex w-full cursor-pointer items-center gap-2 rounded-lg border border-dashed border-border px-2.5 py-2 text-xs font-medium text-foreground transition-colors hover:bg-muted/50"
          >
            <LibraryBig className="h-3.5 w-3.5 shrink-0" />
            <span>New collection</span>
          </button>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setCollectionsOpen(false)}>
              Cancel
            </Button>
            <Button type="button" onClick={handleSaveCollections} disabled={busy}>
              {busy ? 'Saving...' : 'Save'}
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
        <article className="group flex items-center gap-3 rounded-xl border border-border/70 bg-card px-3 py-2.5 shadow-2xs transition-colors hover:border-foreground/25 sm:gap-4 sm:px-4 sm:py-3">
          <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-border/70 bg-muted sm:h-16 sm:w-16">
            <Link href={`/library/${link.id}`} className="block h-full w-full">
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
                compact
                onUnavailable={() => setFailedThumbUrl(link.thumbnailUrl ?? null)}
                className="h-full w-full"
              />
            </Link>
            {videoAction && (videoAction.mode === 'external' || openPlayVideo) && (
              <ThumbnailPlayButton
                title={displayTitle}
                hasThumbnail={Boolean(link.thumbnailUrl) && failedThumbUrl !== link.thumbnailUrl}
                compact
                href={videoAction.mode === 'external' ? link.url : undefined}
                providerLabel={
                  videoAction.mode === 'external' ? videoAction.providerLabel : undefined
                }
                onClick={
                  videoAction.mode === 'inline' && openPlayVideo
                    ? e => {
                        e.preventDefault();
                        e.stopPropagation();
                        openPlayVideo(link);
                      }
                    : undefined
                }
              />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <Link
              href={`/library/${link.id}`}
              className="block text-sm font-semibold leading-snug tracking-tight text-foreground line-clamp-2 transition-opacity hover:opacity-75 sm:line-clamp-1 sm:text-[15px]"
            >
              {displayTitle}
            </Link>

            <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-muted-foreground sm:gap-x-2 sm:text-xs">
              <span className="inline-flex items-center gap-1.5 font-medium text-foreground/80">
                {link.sourceIcon ? (
                  <CollectionIcon
                    name={link.sourceIcon}
                    className="h-3.5 w-3.5 shrink-0"
                    style={link.sourceColor ? { color: link.sourceColor } : undefined}
                  />
                ) : null}
                <span>{platformName}</span>
              </span>
              <span aria-hidden="true">·</span>
              <Link
                href={`/collections/${primaryCollection.id}`}
                title={allCollectionNames}
                className="inline-flex min-w-0 items-center gap-1.5 transition-colors hover:text-foreground"
              >
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: primaryCollection.color }}
                />
                <span className="max-w-35 truncate sm:max-w-50">{primaryCollection.name}</span>
                {extraCollectionsCount > 0 && (
                  <span className="shrink-0 rounded-full bg-secondary px-1.5 text-[10px] font-medium text-secondary-foreground tabular-nums">
                    +{extraCollectionsCount}
                  </span>
                )}
              </Link>
              <span aria-hidden="true">·</span>
              <span className="shrink-0 tabular-nums">{savedAgo}</span>
              {optimisticPin && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 font-medium text-amber-600 dark:text-amber-400">
                    <Pin className="h-3 w-3 fill-current" />
                    <span>Pinned</span>
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={handleToggleFavorite}
              aria-label={optimisticFav ? 'Remove from Favorites' : 'Add to Favorites'}
              title={optimisticFav ? 'Remove from Favorites' : 'Add to Favorites'}
              className="h-8 w-8 rounded-full text-muted-foreground hover:text-foreground"
            >
              <Heart className={cn('h-4 w-4', optimisticFav && 'fill-rose-500 text-rose-500')} />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              asChild
              className="hidden h-8 w-8 rounded-full text-muted-foreground hover:text-foreground sm:inline-flex"
              title={`Open on ${platformName}`}
            >
              <a
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Open ${displayTitle} on ${platformName}`}
              >
                <ArrowUpRight className="h-4 w-4" />
              </a>
            </Button>
            {renderActionMenu('h-8 w-8 rounded-full text-muted-foreground hover:text-foreground')}
          </div>
        </article>
        {dialogs}
      </>
    );
  }

  const hasThumbnail = Boolean(link.thumbnailUrl) && failedThumbUrl !== link.thumbnailUrl;

  return (
    <>
      <article className="group relative w-full overflow-hidden rounded-2xl border border-border/70 bg-card shadow-xs transition-all duration-200 hover:border-foreground/30 hover:shadow-md">
        <div
          className="relative aspect-4/5 w-full overflow-hidden bg-muted"
          style={{ aspectRatio: '4 / 5' }}
        >
          <Link href={`/library/${link.id}`} className="block h-full w-full">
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
              imageClassName="transition-transform duration-300 group-hover:scale-105"
            />
          </Link>

          <div
            className={cn(
              'pointer-events-none absolute inset-0',
              hasThumbnail
                ? 'bg-linear-to-t from-black/85 via-black/15 to-black/30'
                : 'bg-linear-to-t from-card via-card/30 to-transparent'
            )}
          />

          <div className="absolute left-2.5 top-2.5 z-10 flex items-center gap-1.5">
            <span
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium backdrop-blur-md',
                hasThumbnail
                  ? 'border-white/20 bg-black/55 text-white'
                  : 'border-border bg-card/90 text-foreground'
              )}
            >
              {link.sourceIcon ? (
                <CollectionIcon
                  name={link.sourceIcon}
                  className="h-3 w-3 shrink-0"
                  style={link.sourceColor ? { color: link.sourceColor } : undefined}
                />
              ) : null}
              <span>{platformName}</span>
            </span>

            {optimisticPin && (
              <span
                aria-label="Pinned"
                title="Pinned in collection"
                className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-amber-400/50 bg-amber-500/90 text-white backdrop-blur-md"
              >
                <Pin className="h-3 w-3 fill-current" />
              </span>
            )}
          </div>

          <div className="absolute right-2.5 top-2.5 z-10 flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleToggleFavorite}
              aria-label={optimisticFav ? 'Remove from Favorites' : 'Add to Favorites'}
              className={cn(
                'flex h-8 w-8 items-center justify-center rounded-full border shadow-xs backdrop-blur-md transition-all active:scale-95 hover:scale-105 cursor-pointer',
                hasThumbnail
                  ? 'border-white/20 bg-black/55 text-white hover:bg-black/80'
                  : 'border-border bg-card/90 text-muted-foreground hover:text-foreground'
              )}
            >
              <Heart
                className={cn(
                  'h-4 w-4',
                  optimisticFav
                    ? 'fill-rose-500 text-rose-500'
                    : hasThumbnail
                      ? 'text-white'
                      : 'text-muted-foreground'
                )}
              />
            </button>

            {renderActionMenu(
              cn(
                'h-8 w-8 rounded-full border shadow-xs backdrop-blur-md transition-colors',
                hasThumbnail
                  ? 'border-white/20 bg-black/55 text-white hover:bg-black/80 hover:text-white'
                  : 'border-border bg-card/90 text-muted-foreground hover:bg-muted hover:text-foreground'
              )
            )}
          </div>

          {videoAction && (videoAction.mode === 'external' || openPlayVideo) && (
            <ThumbnailPlayButton
              title={displayTitle}
              hasThumbnail={hasThumbnail}
              href={videoAction.mode === 'external' ? link.url : undefined}
              providerLabel={
                videoAction.mode === 'external' ? videoAction.providerLabel : undefined
              }
              onClick={
                videoAction.mode === 'inline' && openPlayVideo
                  ? e => {
                      e.preventDefault();
                      e.stopPropagation();
                      openPlayVideo(link);
                    }
                  : undefined
              }
            />
          )}

          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 p-3.5">
            <Link
              href={`/library/${link.id}`}
              className={cn(
                'pointer-events-auto block text-sm font-semibold leading-snug tracking-tight line-clamp-2 transition-opacity hover:opacity-85',
                hasThumbnail ? 'text-white' : 'text-foreground'
              )}
            >
              {displayTitle}
            </Link>
            <div
              title={allCollectionNames}
              className={cn(
                'mt-1.5 flex items-center gap-1.5 text-[11px]',
                hasThumbnail ? 'text-white/75' : 'text-muted-foreground'
              )}
            >
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: primaryCollection.color }}
              />
              <span className="truncate">{primaryCollection.name}</span>
              {extraCollectionsCount > 0 && (
                <span
                  className={cn(
                    'shrink-0 rounded-full px-1.5 text-[10px] font-medium tabular-nums',
                    hasThumbnail
                      ? 'bg-white/20 text-white'
                      : 'bg-secondary text-secondary-foreground'
                  )}
                >
                  +{extraCollectionsCount}
                </span>
              )}
              <span aria-hidden="true">·</span>
              <span className="shrink-0 tabular-nums">{savedAgo}</span>
            </div>
          </div>
        </div>
      </article>
      {dialogs}
    </>
  );
}
