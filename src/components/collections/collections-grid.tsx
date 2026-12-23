'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CircleFadingPlus,
  Ellipsis,
  LibraryBig,
  Search,
  SquarePen,
  Trash2,
} from 'lucide-react';
import { toast } from '@/components/ui/toast';
import { useCollectionMutations, useCollectionsQuery } from '@/hooks/api/use-vault';
import { useVaultActions } from '@/components/vault/vault-action-context';
import type { Collection } from '@/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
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

export function CollectionsGrid({ collections }: { collections: Collection[] }) {
  const { openCreateCollection, openEditCollection, openQuickCapture } = useVaultActions();
  const { data } = useCollectionsQuery(collections);
  const { deleteCollection } = useCollectionMutations();

  const items = data?.data ?? collections;
  const [search, setSearch] = React.useState('');
  const [deleting, setDeleting] = React.useState<Collection | null>(null);
  const [busy, setBusy] = React.useState(false);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      c => c.name.toLowerCase().includes(q) || (c.description ?? '').toLowerCase().includes(q)
    );
  }, [items, search]);

  const handleDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      const res = await deleteCollection(deleting.id);
      const moved = res.data?.movedCount ?? 0;
      const removed = res.data?.removedFromCount ?? 0;
      const message =
        moved > 0 && removed > 0
          ? `Deleted "${deleting.name}": moved ${moved} solo link${moved === 1 ? '' : 's'} to Uncategorized and unlinked ${removed} shared link${removed === 1 ? '' : 's'}`
          : moved > 0
            ? `Deleted "${deleting.name}" and moved ${moved} link${moved === 1 ? '' : 's'} to Uncategorized`
            : removed > 0
              ? `Deleted "${deleting.name}" (${removed} link${removed === 1 ? '' : 's'} kept in other collections)`
              : `Deleted "${deleting.name}"`;
      toast.success(message);
      setDeleting(null);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to delete collection.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Filter collections..."
            className="h-9 pl-10"
          />
        </div>
        <Button type="button" onClick={openCreateCollection} className="w-full sm:w-auto">
          <CircleFadingPlus className="h-4 w-4" />
          New Collection
        </Button>
      </div>

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card px-6 py-14 text-center">
          <LibraryBig className="h-8 w-8 text-muted-foreground" />
          <h3 className="mt-3 text-sm font-semibold">
            {items.length === 0 ? 'No collections yet' : 'No matching collections'}
          </h3>
          <p className="mt-1 max-w-sm text-xs text-muted-foreground">
            {items.length === 0
              ? 'Create a collection to group saved Reels.'
              : 'No collections match your search.'}
          </p>
          <Button type="button" size="sm" className="mt-4" onClick={openCreateCollection}>
            <CircleFadingPlus className="h-4 w-4" />
            New Collection
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map(collection => (
            <div
              key={collection.id}
              className="group flex flex-col justify-between rounded-xl border border-border bg-card p-5 transition-colors hover:border-foreground/25"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <Link
                    href={`/collections/${collection.id}`}
                    className="flex min-w-0 items-center gap-3"
                  >
                    <span
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border bg-background"
                      style={{ borderColor: collection.color }}
                    >
                      <CollectionIcon
                        name={collection.icon}
                        className="h-4 w-4"
                        style={{ color: collection.color }}
                      />
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="h-2 w-2 rounded-full shrink-0"
                          style={{ backgroundColor: collection.color }}
                        />
                        <h2 className="truncate text-[15px] font-semibold tracking-tight text-foreground group-hover:opacity-75">
                          {collection.name}
                        </h2>
                      </div>
                      <p className="text-xs text-muted-foreground tabular-nums">
                        {collection.itemCount} {collection.itemCount === 1 ? 'link' : 'links'}
                      </p>
                    </div>
                  </Link>

                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        className="h-7 w-7 shrink-0"
                        aria-label={`Actions for ${collection.name}`}
                      >
                        <Ellipsis className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onSelect={() => openQuickCapture(collection.id)}>
                        <CircleFadingPlus className="h-4 w-4" />
                        Add link here
                      </DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => openEditCollection(collection)}>
                        <SquarePen className="h-4 w-4" />
                        Edit collection
                      </DropdownMenuItem>
                      {collection.name.trim().toLowerCase() !== 'uncategorized' && (
                        <>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            onSelect={() => setDeleting(collection)}
                            className="text-red-600 focus:text-red-600 dark:text-red-400 dark:focus:text-red-400"
                          >
                            <Trash2 className="h-4 w-4" />
                            Delete collection
                          </DropdownMenuItem>
                        </>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>

                {collection.description ? (
                  <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                    {collection.description}
                  </p>
                ) : (
                  <p className="text-xs italic text-muted-foreground/75">No description</p>
                )}

                <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[11px] text-muted-foreground tabular-nums">
                  <span className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-2 py-0.5">
                    <SourceTypeIcon sourceType="video" className="h-3 w-3 text-foreground/75" />
                    <span>{collection.sourceCounts.video} Video</span>
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-2 py-0.5">
                    <SourceTypeIcon sourceType="post" className="h-3 w-3 text-foreground/75" />
                    <span>{collection.sourceCounts.post} Post</span>
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-2 py-0.5">
                    <SourceTypeIcon sourceType="reading" className="h-3 w-3 text-foreground/75" />
                    <span>{collection.sourceCounts.reading} Reading</span>
                  </span>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-border pt-3">
                <button
                  type="button"
                  onClick={() => openQuickCapture(collection.id)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  <CircleFadingPlus className="h-3.5 w-3.5" />
                  Add link
                </button>
                <Link
                  href={`/collections/${collection.id}`}
                  className="inline-flex items-center gap-1 text-xs font-medium text-foreground underline-offset-4 hover:underline"
                >
                  Open
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog open={Boolean(deleting)} onOpenChange={open => !open && setDeleting(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete collection?</DialogTitle>
            <DialogDescription>
              {deleting && deleting.itemCount > 0
                ? deleting.name.toLowerCase() === 'uncategorized'
                  ? 'Move all links out of Uncategorized before deleting it.'
                  : `"${deleting.name}" will be deleted. Links only in this collection will move to Uncategorized; links also saved in other collections will stay there.`
                : `Delete "${deleting?.name}" permanently?`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDeleting(null)}>
              Cancel
            </Button>
            <Button type="button" variant="destructive" onClick={handleDelete} disabled={busy}>
              {busy ? 'Deleting...' : 'Delete'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
