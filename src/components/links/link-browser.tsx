'use client';

import * as React from 'react';
import { isAfter, subDays } from 'date-fns';
import {
  CircleFadingPlus,
  Bookmark,
  ChevronDown,
  Heart,
  LayoutGrid,
  LayoutList,
  ListFilter,
  Search,
  X,
} from 'lucide-react';
import { SOURCE_TYPE_OPTIONS } from '@/constants/sources.constant';
import { useCollectionsQuery, useLinksQuery } from '@/hooks/api/use-vault';
import { getLinkDisplayTitle } from '@/lib/utils/source';
import { useVaultActions } from '@/components/vault/vault-action-context';
import type { Collection, SavedLink, SourceType, Tag } from '@/types';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { CollectionIcon } from '@/components/collections/collection-icon';
import { LinkCard } from '@/components/links/link-card';

type SortOption = 'newest' | 'oldest' | 'updated' | 'alpha';
type TaskFilter = 'all' | 'has_tasks' | 'todo' | 'in_progress' | 'done' | 'no_tasks';
type DateFilter = 'all' | '7d' | '30d' | '90d';

export function LinkBrowser({
  links: initialLinks,
  collections: initialCollections,
  tags: initialTags,
  fixedCollectionId,
  favoritesOnly = false,
  emptyTitle = 'No links yet',
  emptyDescription = 'Save your first Reel, post, or article to get started.',
}: {
  links: SavedLink[];
  collections: Collection[];
  tags: Tag[];
  fixedCollectionId?: string;
  favoritesOnly?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
}) {
  const { openAddLink, openQuickCapture, sources } = useVaultActions();
  const { data: linksResponse } = useLinksQuery(initialLinks, {
    collectionId: fixedCollectionId,
    favoritesOnly,
  });
  const { data: collectionsResponse } = useCollectionsQuery(initialCollections);
  const links = React.useMemo(
    () => linksResponse?.data ?? initialLinks,
    [linksResponse?.data, initialLinks]
  );
  const collections = React.useMemo(
    () => collectionsResponse?.data ?? initialCollections,
    [collectionsResponse?.data, initialCollections]
  );
  const availableTags = React.useMemo(() => {
    const tagMap = new Map<string, Tag>();
    for (const tag of initialTags) {
      tagMap.set(tag.name.toLowerCase(), tag);
    }
    for (const link of links) {
      for (const tag of link.tags) {
        tagMap.set(tag.name.toLowerCase(), tag);
      }
    }
    return Array.from(tagMap.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [initialTags, links]);

  const [viewMode, setViewMode] = React.useState<'grid' | 'list'>('grid');
  const [search, setSearch] = React.useState('');
  const [typeFilter, setTypeFilter] = React.useState<'all' | SourceType>('all');
  const [sourceFilter, setSourceFilter] = React.useState<string>('all');
  const [collectionFilter, setCollectionFilter] = React.useState<string>(
    fixedCollectionId ?? 'all'
  );
  const [onlyFavs, setOnlyFavs] = React.useState(favoritesOnly);
  const [taskFilter, setTaskFilter] = React.useState<TaskFilter>('all');
  const [dateFilter, setDateFilter] = React.useState<DateFilter>('all');
  const [tagFilter, setTagFilter] = React.useState<string>('all');
  const [sortBy, setSortBy] = React.useState<SortOption>('newest');

  const activeCollectionFilter = React.useMemo(() => {
    if (fixedCollectionId) return fixedCollectionId;
    if (collectionFilter === 'all') return 'all';
    return collections.some(c => c.id === collectionFilter) ? collectionFilter : 'all';
  }, [fixedCollectionId, collectionFilter, collections]);

  const activeSourceFilter = React.useMemo(() => {
    if (sourceFilter === 'all') return 'all';
    return sources.some(s => s.id === sourceFilter) ? sourceFilter : 'all';
  }, [sourceFilter, sources]);

  const filteredLinks = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    const now = new Date();

    const list = links.filter(link => {
      if (fixedCollectionId && link.collectionId !== fixedCollectionId) {
        return false;
      }
      if (
        !fixedCollectionId &&
        activeCollectionFilter !== 'all' &&
        link.collectionId !== activeCollectionFilter
      ) {
        return false;
      }
      if (typeFilter !== 'all' && link.sourceType !== typeFilter) {
        return false;
      }
      if (activeSourceFilter !== 'all' && link.sourceId !== activeSourceFilter) {
        return false;
      }
      if ((favoritesOnly || onlyFavs) && !link.isFavorite) {
        return false;
      }
      if (tagFilter !== 'all') {
        const hasTag = link.tags.some(t => t.name.toLowerCase() === tagFilter.toLowerCase());
        if (!hasTag) return false;
      }

      if (taskFilter !== 'all') {
        if (taskFilter === 'has_tasks' && link.tasks.length === 0) return false;
        if (taskFilter === 'no_tasks' && link.tasks.length > 0) return false;
        if (taskFilter === 'todo' && !link.tasks.some(t => t.status === 'todo')) {
          return false;
        }
        if (taskFilter === 'in_progress' && !link.tasks.some(t => t.status === 'in_progress')) {
          return false;
        }
        if (taskFilter === 'done' && !link.tasks.some(t => t.status === 'done')) {
          return false;
        }
      }

      if (dateFilter !== 'all') {
        const days = dateFilter === '7d' ? 7 : dateFilter === '30d' ? 30 : 90;
        const cutoff = subDays(now, days);
        if (!isAfter(new Date(link.createdAt), cutoff)) {
          return false;
        }
      }

      if (q) {
        const haystack = [
          link.title ?? '',
          link.url,
          link.platform,
          link.sourceName ?? '',
          link.sourceType,
          link.notes ?? '',
          link.collectionName,
          ...link.tags.map(t => t.name),
          ...link.tasks.map(tk => tk.title),
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });

    const isCollectionScoped = Boolean(fixedCollectionId) || activeCollectionFilter !== 'all';
    const sorted = [...list];
    sorted.sort((a, b) => {
      if (isCollectionScoped && a.isPinned !== b.isPinned) {
        return a.isPinned ? -1 : 1;
      }
      if (sortBy === 'newest') {
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
      if (sortBy === 'oldest') {
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      }
      if (sortBy === 'updated') {
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      }
      return getLinkDisplayTitle(a.title, a.url).localeCompare(getLinkDisplayTitle(b.title, b.url));
    });

    return sorted;
  }, [
    links,
    search,
    typeFilter,
    activeSourceFilter,
    fixedCollectionId,
    activeCollectionFilter,
    favoritesOnly,
    onlyFavs,
    tagFilter,
    taskFilter,
    dateFilter,
    sortBy,
  ]);

  const activeFilterCount =
    (typeFilter !== 'all' ? 1 : 0) +
    (activeSourceFilter !== 'all' ? 1 : 0) +
    (!fixedCollectionId && activeCollectionFilter !== 'all' ? 1 : 0) +
    (!favoritesOnly && onlyFavs ? 1 : 0) +
    (taskFilter !== 'all' ? 1 : 0) +
    (dateFilter !== 'all' ? 1 : 0) +
    (tagFilter !== 'all' ? 1 : 0);

  const hasActiveFilters = search.trim() !== '' || activeFilterCount > 0;

  const clearFilters = () => {
    setSearch('');
    setTypeFilter('all');
    setSourceFilter('all');
    if (!fixedCollectionId) setCollectionFilter('all');
    if (!favoritesOnly) setOnlyFavs(false);
    setTaskFilter('all');
    setDateFilter('all');
    setTagFilter('all');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search links, notes, tags, tasks..."
            className="h-9 pl-10 pr-9"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex h-9 items-center rounded-full border border-border bg-background p-0.5"
            role="group"
            aria-label="View mode"
          >
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              title="Grid view"
              className={cn(
                'inline-flex h-7.5 w-7.5 items-center justify-center rounded-full transition-colors cursor-pointer',
                viewMode === 'grid'
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="List view"
              title="List view"
              className={cn(
                'inline-flex h-7.5 w-7.5 items-center justify-center rounded-full transition-colors cursor-pointer',
                viewMode === 'list'
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <LayoutList className="h-3.5 w-3.5" />
            </button>
          </div>

          <Popover>
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant={activeFilterCount > 0 ? 'secondary' : 'outline'}
                className="group h-9"
              >
                <ListFilter className="h-3.5 w-3.5" />
                <span>Filters</span>
                {activeFilterCount > 0 && (
                  <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground tabular-nums">
                    {activeFilterCount}
                  </span>
                )}
                <ChevronDown className="h-3.5 w-3.5 text-muted-foreground transition-transform duration-200 group-data-[state=open]:rotate-180" />
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-[calc(100vw-2rem)] max-w-80 space-y-3.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold">Filter library</span>
                {activeFilterCount > 0 && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="text-xs text-muted-foreground hover:text-foreground underline-offset-4 hover:underline cursor-pointer"
                  >
                    Reset all
                  </button>
                )}
              </div>

              <div className="space-y-1.5">
                <Label className="text-[11px] text-muted-foreground">Category</Label>
                <Select
                  value={typeFilter}
                  onValueChange={v => setTypeFilter(v as 'all' | SourceType)}
                >
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue placeholder="All categories" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All categories</SelectItem>
                    {SOURCE_TYPE_OPTIONS.map(opt => (
                      <SelectItem key={opt.id} value={opt.id}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {sources.length > 0 && (
                <div className="space-y-1.5">
                  <Label className="text-[11px] text-muted-foreground">Source</Label>
                  <Select value={activeSourceFilter} onValueChange={setSourceFilter}>
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue placeholder="All sources" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All sources</SelectItem>
                      {sources.map(src => (
                        <SelectItem key={src.id} value={src.id}>
                          <span className="flex w-full min-w-0 items-center gap-2">
                            <CollectionIcon
                              name={src.icon}
                              className="h-3.5 w-3.5 shrink-0"
                              style={{ color: src.color }}
                            />
                            <span className="min-w-0 flex-1 truncate">{src.name}</span>
                          </span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {!fixedCollectionId && (
                <div className="space-y-1.5">
                  <Label className="text-[11px] text-muted-foreground">Collection</Label>
                  <Select value={activeCollectionFilter} onValueChange={setCollectionFilter}>
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue placeholder="All collections" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All collections</SelectItem>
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
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="space-y-1.5">
                <Label className="text-[11px] text-muted-foreground">Task status</Label>
                <Select value={taskFilter} onValueChange={v => setTaskFilter(v as TaskFilter)}>
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue placeholder="Task status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Any task status</SelectItem>
                    <SelectItem value="has_tasks">Has linked tasks</SelectItem>
                    <SelectItem value="todo">Has Todo tasks</SelectItem>
                    <SelectItem value="in_progress">Has In Progress tasks</SelectItem>
                    <SelectItem value="done">Has Done tasks</SelectItem>
                    <SelectItem value="no_tasks">No tasks yet</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1.5">
                  <Label className="text-[11px] text-muted-foreground">Date saved</Label>
                  <Select value={dateFilter} onValueChange={v => setDateFilter(v as DateFilter)}>
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue placeholder="Date saved" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Any time</SelectItem>
                      <SelectItem value="7d">Last 7 days</SelectItem>
                      <SelectItem value="30d">Last 30 days</SelectItem>
                      <SelectItem value="90d">Last 90 days</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-[11px] text-muted-foreground">Tag</Label>
                  <Select value={tagFilter} onValueChange={setTagFilter}>
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue placeholder="All tags" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All tags</SelectItem>
                      {availableTags.map(tag => (
                        <SelectItem key={tag.id} value={tag.name}>
                          #{tag.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {!favoritesOnly && (
                <Button
                  type="button"
                  variant={onlyFavs ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setOnlyFavs(v => !v)}
                  className="w-full justify-center"
                >
                  <Heart className={cn('h-3.5 w-3.5', onlyFavs && 'fill-current')} />
                  {onlyFavs ? 'Showing favorites only' : 'Favorites only'}
                </Button>
              )}
            </PopoverContent>
          </Popover>

          <Select value={sortBy} onValueChange={v => setSortBy(v as SortOption)}>
            <SelectTrigger className="h-9 w-[155px] text-xs">
              <SelectValue placeholder="Sort by" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="newest">Recently Added</SelectItem>
              <SelectItem value="oldest">Oldest First</SelectItem>
              <SelectItem value="updated">Recently Updated</SelectItem>
              <SelectItem value="alpha">Alphabetical</SelectItem>
            </SelectContent>
          </Select>

          <Button
            type="button"
            onClick={() => openAddLink(fixedCollectionId)}
            className="hidden sm:inline-flex h-9"
          >
            <CircleFadingPlus className="h-4 w-4" />
            Add Link
          </Button>
        </div>
      </div>

      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span className="tabular-nums">
          Showing {filteredLinks.length} of {links.length} {links.length === 1 ? 'link' : 'links'}
        </span>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={clearFilters}
            className="text-foreground underline-offset-4 hover:underline cursor-pointer"
          >
            Clear filters
          </button>
        )}
      </div>

      {filteredLinks.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card px-6 py-14 text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-secondary text-foreground">
            <Bookmark className="h-5 w-5" />
          </div>
          <h3 className="mt-4 text-sm font-semibold">
            {links.length === 0 ? emptyTitle : 'No matching links'}
          </h3>
          <p className="mt-1 max-w-sm text-xs leading-relaxed text-muted-foreground">
            {links.length === 0
              ? emptyDescription
              : 'Try adjusting your search query or clearing active filters.'}
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {links.length === 0 ? (
              <Button type="button" size="sm" onClick={() => openQuickCapture(fixedCollectionId)}>
                <CircleFadingPlus className="h-4 w-4" />
                Add Link
              </Button>
            ) : (
              <Button type="button" variant="outline" size="sm" onClick={clearFilters}>
                Clear filters
              </Button>
            )}
          </div>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filteredLinks.map(link => (
            <LinkCard key={link.id} link={link} collections={collections} viewMode="grid" />
          ))}
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredLinks.map(link => (
            <LinkCard key={link.id} link={link} collections={collections} viewMode="list" />
          ))}
        </div>
      )}
    </div>
  );
}
