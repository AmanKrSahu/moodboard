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
import { useUIStore } from '@/stores/ui-store';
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
import { MultiSelect, type MultiSelectOption } from '@/components/ui/multi-select';

type SortOption = 'newest' | 'oldest' | 'updated' | 'alpha';
type TaskFilter =
  'has_tasks' | 'not_started' | 'todo' | 'in_progress' | 'at_risk' | 'done' | 'no_tasks';
type DateFilter = 'all' | '7d' | '30d' | '90d';

const TASK_FILTER_OPTIONS: MultiSelectOption[] = [
  { value: 'has_tasks', label: 'Has linked tasks' },
  { value: 'not_started', label: 'Has Not Started tasks' },
  { value: 'todo', label: 'Has Todo tasks' },
  { value: 'in_progress', label: 'Has In Progress tasks' },
  { value: 'at_risk', label: 'Has At Risk tasks' },
  { value: 'done', label: 'Has Done tasks' },
  { value: 'no_tasks', label: 'No tasks yet' },
];

function matchesTaskFilter(link: SavedLink, filter: TaskFilter): boolean {
  if (filter === 'has_tasks') return link.tasks.length > 0;
  if (filter === 'no_tasks') return link.tasks.length === 0;
  return link.tasks.some(t => t.status === filter);
}

export function LinkBrowser({
  links: initialLinks,
  collections: initialCollections,
  tags: initialTags,
  fixedCollectionId,
  initialSourceId,
  initialSourceIds,
  favoritesOnly = false,
  emptyTitle = 'No links yet',
  emptyDescription = 'Save your first Reel, post, or article to get started.',
}: {
  links: SavedLink[];
  collections: Collection[];
  tags: Tag[];
  fixedCollectionId?: string;
  initialSourceId?: string;
  initialSourceIds?: string[];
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

  const viewMode = useUIStore(s => s.linkViewMode);
  const setViewMode = useUIStore(s => s.setLinkViewMode);
  const [search, setSearch] = React.useState('');
  const [typeFilters, setTypeFilters] = React.useState<SourceType[]>([]);
  const [sourceFilters, setSourceFilters] = React.useState<string[]>(() => {
    if (initialSourceIds && initialSourceIds.length > 0) return initialSourceIds;
    return initialSourceId ? [initialSourceId] : [];
  });
  const [collectionFilters, setCollectionFilters] = React.useState<string[]>(
    fixedCollectionId ? [fixedCollectionId] : []
  );
  const [onlyFavs, setOnlyFavs] = React.useState(favoritesOnly);
  const [taskFilters, setTaskFilters] = React.useState<TaskFilter[]>([]);
  const [dateFilter, setDateFilter] = React.useState<DateFilter>('all');
  const [tagFilters, setTagFilters] = React.useState<string[]>([]);
  const [sortBy, setSortBy] = React.useState<SortOption>('newest');

  const activeCollectionFilters = React.useMemo(() => {
    if (fixedCollectionId) return [fixedCollectionId];
    return collectionFilters.filter(id => collections.some(c => c.id === id));
  }, [fixedCollectionId, collectionFilters, collections]);

  const activeSourceFilters = React.useMemo(
    () => sourceFilters.filter(id => sources.some(s => s.id === id)),
    [sourceFilters, sources]
  );

  const activeTagFilters = React.useMemo(
    () =>
      tagFilters.filter(name =>
        availableTags.some(t => t.name.toLowerCase() === name.toLowerCase())
      ),
    [tagFilters, availableTags]
  );

  const categoryOptions = React.useMemo<MultiSelectOption[]>(
    () => SOURCE_TYPE_OPTIONS.map(opt => ({ value: opt.id, label: opt.label })),
    []
  );

  const sourceOptions = React.useMemo<MultiSelectOption[]>(
    () =>
      sources.map(src => ({
        value: src.id,
        label: src.name,
        color: src.color,
        icon: (
          <CollectionIcon name={src.icon} className="h-3.5 w-3.5" style={{ color: src.color }} />
        ),
      })),
    [sources]
  );

  const collectionOptions = React.useMemo<MultiSelectOption[]>(
    () =>
      collections.map(c => ({
        value: c.id,
        label: c.name,
        color: c.color,
        icon: <CollectionIcon name={c.icon} className="h-3.5 w-3.5" style={{ color: c.color }} />,
      })),
    [collections]
  );

  const tagOptions = React.useMemo<MultiSelectOption[]>(
    () => availableTags.map(tag => ({ value: tag.name, label: `#${tag.name}` })),
    [availableTags]
  );

  const filteredLinks = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    const now = new Date();

    const list = links.filter(link => {
      const linkCollectionIds =
        link.collections && link.collections.length > 0
          ? link.collections.map(c => c.id)
          : [link.collectionId];
      if (fixedCollectionId && !linkCollectionIds.includes(fixedCollectionId)) {
        return false;
      }
      if (
        !fixedCollectionId &&
        activeCollectionFilters.length > 0 &&
        !activeCollectionFilters.some(cid => linkCollectionIds.includes(cid))
      ) {
        return false;
      }
      if (typeFilters.length > 0 && !typeFilters.includes(link.sourceType)) {
        return false;
      }
      if (
        activeSourceFilters.length > 0 &&
        (!link.sourceId || !activeSourceFilters.includes(link.sourceId))
      ) {
        return false;
      }
      if ((favoritesOnly || onlyFavs) && !link.isFavorite) {
        return false;
      }
      if (activeTagFilters.length > 0) {
        const hasTag = activeTagFilters.some(selectedTag =>
          link.tags.some(t => t.name.toLowerCase() === selectedTag.toLowerCase())
        );
        if (!hasTag) return false;
      }

      if (taskFilters.length > 0 && !taskFilters.some(filter => matchesTaskFilter(link, filter))) {
        return false;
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
          ...(link.collections?.map(c => c.name) ?? []),
          ...link.tags.map(t => t.name),
          ...link.tasks.map(tk => tk.title),
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });

    const isCollectionScoped = Boolean(fixedCollectionId) || activeCollectionFilters.length === 1;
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
    typeFilters,
    activeSourceFilters,
    fixedCollectionId,
    activeCollectionFilters,
    favoritesOnly,
    onlyFavs,
    activeTagFilters,
    taskFilters,
    dateFilter,
    sortBy,
  ]);

  const activeFilterCount =
    typeFilters.length +
    activeSourceFilters.length +
    (!fixedCollectionId ? activeCollectionFilters.length : 0) +
    (!favoritesOnly && onlyFavs ? 1 : 0) +
    taskFilters.length +
    (dateFilter !== 'all' ? 1 : 0) +
    activeTagFilters.length;

  const hasActiveFilters = search.trim() !== '' || activeFilterCount > 0;

  const syncSourceQueryParam = (nextSourceIds: string[]) => {
    if (typeof window === 'undefined' || !window.location.search) return;
    const params = new URLSearchParams(window.location.search);
    if (!params.has('source')) return;
    if (nextSourceIds.length === 0) {
      params.delete('source');
    } else {
      params.set('source', nextSourceIds.join(','));
    }
    const qs = params.toString();
    window.history.replaceState(
      null,
      '',
      qs ? `${window.location.pathname}?${qs}` : window.location.pathname
    );
  };

  const handleSourceFiltersChange = (nextSourceIds: string[]) => {
    setSourceFilters(nextSourceIds);
    syncSourceQueryParam(nextSourceIds);
  };

  const clearFilters = () => {
    setSearch('');
    setTypeFilters([]);
    setSourceFilters([]);
    syncSourceQueryParam([]);
    if (!fixedCollectionId) setCollectionFilters([]);
    if (!favoritesOnly) setOnlyFavs(false);
    setTaskFilters([]);
    setDateFilter('all');
    setTagFilters([]);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-md">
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

        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:flex-nowrap">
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
            <PopoverContent
              align="end"
              className="max-h-[min(78dvh,34rem)] w-[calc(100vw-2rem)] max-w-80 space-y-3.5 overflow-y-auto"
            >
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
                <MultiSelect
                  options={categoryOptions}
                  value={typeFilters}
                  onChange={vals => setTypeFilters(vals as SourceType[])}
                  placeholder="All categories"
                />
              </div>

              {sources.length > 0 && (
                <div className="space-y-1.5">
                  <Label className="text-[11px] text-muted-foreground">Source</Label>
                  <MultiSelect
                    options={sourceOptions}
                    value={activeSourceFilters}
                    onChange={handleSourceFiltersChange}
                    placeholder="All sources"
                    summaryFormat="dots-count"
                  />
                </div>
              )}

              {!fixedCollectionId && (
                <div className="space-y-1.5">
                  <Label className="text-[11px] text-muted-foreground">Collection</Label>
                  <MultiSelect
                    options={collectionOptions}
                    value={activeCollectionFilters}
                    onChange={setCollectionFilters}
                    placeholder="All collections"
                    summaryFormat="dots-count"
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <Label className="text-[11px] text-muted-foreground">Task status</Label>
                <MultiSelect
                  options={TASK_FILTER_OPTIONS}
                  value={taskFilters}
                  onChange={vals => setTaskFilters(vals as TaskFilter[])}
                  placeholder="Any task status"
                />
              </div>

              <div className="grid grid-cols-2 items-start gap-2.5">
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
                  <MultiSelect
                    options={tagOptions}
                    value={activeTagFilters}
                    onChange={setTagFilters}
                    placeholder="All tags"
                    emptyText="No tags yet"
                  />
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
            <SelectTrigger className="ml-auto h-9 w-36 text-xs sm:ml-0 sm:w-38.75">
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
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[repeat(auto-fill,minmax(260px,1fr))] sm:gap-5">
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
