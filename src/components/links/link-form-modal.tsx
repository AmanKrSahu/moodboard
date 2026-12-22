'use client';

import * as React from 'react';
import {
  CircleFadingPlus,
  CheckCircle2,
  ChevronDown,
  ClipboardPaste,
  Globe,
  Heart,
  LibraryBig,
  Loader2,
  Pin,
  SlidersHorizontal,
  Sparkles,
  SquarePen,
  X,
} from 'lucide-react';
import { toast } from '@/components/ui/toast';
import { SOURCE_TYPE_OPTIONS } from '@/constants/sources.constant';
import { ApiError } from '@/hooks/api/use-api';
import { useLinkMutations } from '@/hooks/api/use-vault';
import { useOptionalVaultActions } from '@/components/vault/vault-action-context';
import { matchSourceForUrl, normalizeSourceUrl } from '@/lib/utils/source';
import type { Collection, SavedLink, Source, SourceType } from '@/types';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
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
import { MarkdownNotesEditor } from '@/components/links/markdown-notes';
import { LinkThumbnail, SourceTypeIcon } from '@/components/links/link-thumbnail';
import { MultiSelect, type MultiSelectOption } from '@/components/ui/multi-select';

function LinkFormModalInner({
  onClose,
  collections,
  sources,
  editingLink,
  defaultCollectionId,
  quickMode,
  existingLinks = [],
  onOpenExistingLink,
  onSuccess,
}: {
  onClose: () => void;
  collections: Collection[];
  sources: Source[];
  editingLink?: SavedLink | null;
  defaultCollectionId?: string;
  quickMode: boolean;
  existingLinks?: SavedLink[];
  onOpenExistingLink?: (link: SavedLink) => void;
  onSuccess?: (id?: string) => void;
}) {
  const { createLink, updateLink } = useLinkMutations();
  const vaultActions = useOptionalVaultActions();
  const isEditing = Boolean(editingLink);

  const fallbackCollectionId = React.useMemo(() => {
    if (defaultCollectionId && collections.some(c => c.id === defaultCollectionId)) {
      return defaultCollectionId;
    }
    const uncat = collections.find(c => c.name.toLowerCase() === 'uncategorized');
    return uncat?.id ?? collections[0]?.id ?? '';
  }, [collections, defaultCollectionId]);

  const [url, setUrl] = React.useState(editingLink?.url ?? '');
  const [sourceId, setSourceId] = React.useState<string | null>(editingLink?.sourceId ?? null);
  const [manualSourceChosen, setManualSourceChosen] = React.useState(Boolean(editingLink));
  const [sourceType, setSourceType] = React.useState<SourceType>(
    editingLink?.sourceType ?? 'video'
  );
  const [manualTypeChosen, setManualTypeChosen] = React.useState(Boolean(editingLink));
  const [collectionIds, setCollectionIds] = React.useState<string[]>(() => {
    if (editingLink) {
      const existingIds =
        editingLink.collections && editingLink.collections.length > 0
          ? editingLink.collections.map(c => c.id)
          : editingLink.collectionId
            ? [editingLink.collectionId]
            : [];
      return Array.from(new Set(existingIds));
    }
    return fallbackCollectionId ? [fallbackCollectionId] : [];
  });

  const collectionOptions = React.useMemo<MultiSelectOption[]>(
    () =>
      collections.map(col => ({
        value: col.id,
        label: col.name,
        icon: (
          <CollectionIcon name={col.icon} className="h-3.5 w-3.5" style={{ color: col.color }} />
        ),
      })),
    [collections]
  );

  const selectedCollections = React.useMemo(
    () =>
      collectionIds
        .map(id => collections.find(col => col.id === id))
        .filter((col): col is Collection => Boolean(col)),
    [collectionIds, collections]
  );
  const [title, setTitle] = React.useState(editingLink?.title ?? '');
  const [description, setDescription] = React.useState(editingLink?.description ?? '');
  const [thumbnailUrl, setThumbnailUrl] = React.useState(editingLink?.thumbnailUrl ?? '');
  const [notes, setNotes] = React.useState(editingLink?.notes ?? '');
  const [tags, setTags] = React.useState<string[]>(editingLink?.tags.map(t => t.name) ?? []);
  const [tagDraft, setTagDraft] = React.useState('');
  const [isFavorite, setIsFavorite] = React.useState(editingLink?.isFavorite ?? false);
  const [isPinned, setIsPinned] = React.useState(editingLink?.isPinned ?? false);
  const [showAdvanced, setShowAdvanced] = React.useState(!quickMode || isEditing);
  const [fetchingMeta, setFetchingMeta] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const tagInputRef = React.useRef<HTMLInputElement>(null);
  const titleEditedRef = React.useRef(Boolean(editingLink?.title));
  const thumbEditedRef = React.useRef(Boolean(editingLink?.thumbnailUrl));
  const lastFetchedUrlRef = React.useRef<string>(editingLink?.url ?? '');
  const fetchAbortRef = React.useRef<AbortController | null>(null);
  const metaRequestIdRef = React.useRef(0);

  const urlCheck = React.useMemo(() => {
    if (!url.trim()) return null;
    return normalizeSourceUrl(url);
  }, [url]);

  const existingByUrl = React.useMemo(() => {
    const map = new Map<string, SavedLink>();
    for (const item of existingLinks) {
      map.set(item.url, item);
      const norm = normalizeSourceUrl(item.url);
      if (norm.valid && !map.has(norm.normalizedUrl)) {
        map.set(norm.normalizedUrl, item);
      }
    }
    return map;
  }, [existingLinks]);

  const duplicateLink = React.useMemo(() => {
    if (!urlCheck?.valid) return null;
    const match = existingByUrl.get(urlCheck.normalizedUrl);
    if (!match) return null;
    if (editingLink && match.id === editingLink.id) return null;
    return match;
  }, [urlCheck, existingByUrl, editingLink]);

  const switchToExistingLink = React.useCallback(
    (link: SavedLink) => {
      if (!onOpenExistingLink) return false;
      metaRequestIdRef.current += 1;
      fetchAbortRef.current?.abort();
      setFetchingMeta(false);
      toast.info('This URL is already saved — opened for editing.');
      onOpenExistingLink(link);
      return true;
    },
    [onOpenExistingLink]
  );

  React.useEffect(() => {
    return () => {
      fetchAbortRef.current?.abort();
    };
  }, []);

  const fetchUrlMetadata = React.useCallback(async (targetUrl: string, manual = false) => {
    fetchAbortRef.current?.abort();
    const controller = new AbortController();
    fetchAbortRef.current = controller;
    const reqId = ++metaRequestIdRef.current;
    setFetchingMeta(true);

    try {
      const res = await fetch('/api/links/metadata', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: targetUrl }),
        signal: controller.signal,
      });
      if (!res.ok || reqId !== metaRequestIdRef.current) return;
      const json = (await res.json()) as {
        success?: boolean;
        data?: {
          title?: string | null;
          description?: string | null;
          thumbnailUrl?: string | null;
        };
      };
      if (reqId !== metaRequestIdRef.current) return;
      const meta = json.data;
      if (!meta) return;

      let filledCount = 0;
      if (meta.title && (!titleEditedRef.current || manual)) {
        setTitle(prev => (prev.trim() && !manual ? prev : meta.title!));
        filledCount++;
      }
      if (meta.thumbnailUrl && (!thumbEditedRef.current || manual)) {
        setThumbnailUrl(prev => (prev.trim() && !manual ? prev : meta.thumbnailUrl!));
        filledCount++;
      }
      if (meta.description) {
        setDescription(prev => (prev && !manual ? prev : meta.description || ''));
      }
      if (manual) {
        if (filledCount > 0) {
          toast.success('Captured link title and thumbnail preview');
        } else {
          toast.info('No preview metadata exposed by this page');
        }
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      if (manual) {
        toast.error('Could not fetch preview details for this URL.');
      }
    } finally {
      if (reqId === metaRequestIdRef.current) {
        setFetchingMeta(false);
      }
    }
  }, []);

  React.useEffect(() => {
    if (isEditing || duplicateLink) return;
    if (!urlCheck || !urlCheck.valid) return;
    if (lastFetchedUrlRef.current === urlCheck.normalizedUrl) return;

    const timer = window.setTimeout(() => {
      lastFetchedUrlRef.current = urlCheck.normalizedUrl;
      void fetchUrlMetadata(urlCheck.normalizedUrl, false);
    }, 550);

    return () => window.clearTimeout(timer);
  }, [isEditing, duplicateLink, urlCheck, fetchUrlMetadata]);

  const handleUrlChange = (nextUrl: string) => {
    setUrl(nextUrl);
    setErrorMsg(null);

    const trimmed = nextUrl.trim();
    const check = trimmed ? normalizeSourceUrl(nextUrl) : null;

    if (!isEditing) {
      const nextNormalized = check?.valid ? check.normalizedUrl : '';
      if (!trimmed || nextNormalized !== lastFetchedUrlRef.current) {
        metaRequestIdRef.current += 1;
        fetchAbortRef.current?.abort();
        setFetchingMeta(false);
        lastFetchedUrlRef.current = '';
        if (!titleEditedRef.current) {
          setTitle('');
        }
        if (!thumbEditedRef.current) {
          setThumbnailUrl('');
        }
        setDescription('');
      }
    }

    if (!trimmed) {
      if (!manualSourceChosen) {
        setSourceId(null);
      }
      if (!manualTypeChosen) {
        setSourceType('video');
      }
      return;
    }

    const matchedSource = matchSourceForUrl(nextUrl, sources);
    if (!manualSourceChosen) {
      setSourceId(matchedSource?.id ?? null);
    }

    if (!manualTypeChosen) {
      if (check?.valid) {
        setSourceType(check.sourceType);
      } else if (matchedSource?.sourceType) {
        setSourceType(matchedSource.sourceType);
      }
    }
  };

  const handlePasteClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        toast.info('Clipboard is empty');
        return;
      }
      const trimmed = text.trim();
      const check = normalizeSourceUrl(trimmed);
      if (!isEditing && check.valid) {
        const match = existingByUrl.get(check.normalizedUrl);
        if (match && switchToExistingLink(match)) {
          return;
        }
      }
      handleUrlChange(trimmed);
      toast.success('Pasted URL from clipboard');
    } catch {
      toast.info('Use Ctrl+V / Cmd+V in the URL field');
    }
  };

  const handleUrlInputPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    if (isEditing || !onOpenExistingLink) return;
    const pasted = e.clipboardData.getData('text').trim();
    if (!pasted) return;
    const check = normalizeSourceUrl(pasted);
    if (!check.valid) return;
    const match = existingByUrl.get(check.normalizedUrl);
    if (match) {
      e.preventDefault();
      switchToExistingLink(match);
    }
  };

  const commitTagDraft = (rawValue?: string) => {
    const candidate = (rawValue ?? tagDraft).trim().toLowerCase().replace(/^#/, '');
    if (!candidate) {
      setTagDraft('');
      return;
    }
    if (candidate.length > 32) {
      toast.error('Tags must be 32 characters or fewer.');
      return;
    }
    if (!tags.includes(candidate)) {
      if (tags.length >= 15) {
        toast.error('You can add up to 15 tags.');
        return;
      }
      setTags(prev => [...prev, candidate]);
    }
    setTagDraft('');
  };

  const handleTagKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      commitTagDraft();
    } else if (e.key === 'Backspace' && tagDraft === '' && tags.length > 0) {
      e.preventDefault();
      setTags(prev => prev.slice(0, -1));
    }
  };

  const handleTagChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    if (val.includes(',')) {
      const parts = val.split(',');
      const last = parts.pop() ?? '';
      const validParts = parts
        .map(p => p.trim().toLowerCase().replace(/^#/, ''))
        .filter(p => p.length > 0 && p.length <= 32);
      if (validParts.length > 0) {
        setTags(prev => Array.from(new Set([...prev, ...validParts])).slice(0, 15));
      }
      setTagDraft(last);
      return;
    }
    setTagDraft(val);
  };

  const removeTag = (tagToRemove: string) => {
    setTags(prev => prev.filter(t => t !== tagToRemove));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!isEditing && duplicateLink && switchToExistingLink(duplicateLink)) {
      return;
    }

    if (collectionIds.length === 0) {
      setErrorMsg('Please select at least one collection.');
      return;
    }

    const primaryCollectionId = collectionIds[0];
    const pendingTag = tagDraft.trim().toLowerCase();
    const finalTags =
      pendingTag && pendingTag.length <= 32
        ? Array.from(new Set([...tags, pendingTag])).slice(0, 15)
        : tags;

    setSubmitting(true);
    try {
      if (isEditing && editingLink) {
        await updateLink({
          id: editingLink.id,
          url,
          sourceType,
          sourceId,
          collectionId: primaryCollectionId,
          collectionIds,
          title,
          description: description || undefined,
          notes,
          thumbnailUrl,
          tags: finalTags,
          isFavorite,
          isPinned,
        });
      } else {
        const res = await createLink({
          url,
          sourceType,
          sourceId,
          collectionId: primaryCollectionId,
          collectionIds,
          title,
          description: description || undefined,
          notes,
          thumbnailUrl,
          tags: finalTags,
          isFavorite,
          isPinned,
        });
        toast.success('Link saved to your library');
        onClose();
        onSuccess?.(res.data?.id);
        return;
      }

      toast.success('Link updated');
      onClose();
      onSuccess?.(editingLink?.id);
    } catch (error) {
      if (
        !isEditing &&
        error instanceof ApiError &&
        error.code === 'DUPLICATE_URL' &&
        onOpenExistingLink
      ) {
        const cachedMatch =
          (error.existingLinkId
            ? existingLinks.find(item => item.id === error.existingLinkId)
            : null) ?? duplicateLink;
        if (cachedMatch && switchToExistingLink(cachedMatch)) {
          return;
        }
        if (error.existingLinkId) {
          try {
            const detailRes = await fetch(`/api/links/${encodeURIComponent(error.existingLinkId)}`);
            if (detailRes.ok) {
              const detailJson = (await detailRes.json()) as {
                success?: boolean;
                data?: SavedLink;
              };
              if (detailJson.success && detailJson.data && switchToExistingLink(detailJson.data)) {
                return;
              }
            }
          } catch {
            // Fall through to standard error display if fetch fails.
          }
        }
      }
      setErrorMsg(error instanceof Error ? error.message : 'Could not save link.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>
          {isEditing ? 'Edit link' : quickMode ? 'Quick capture' : 'Save link'}
        </DialogTitle>
        <DialogDescription>
          {quickMode && !isEditing
            ? 'Paste any Reel, video, post, or article link.'
            : 'Save a link, organize it, and attach notes.'}
        </DialogDescription>
      </DialogHeader>

      <form onSubmit={handleSubmit} className="space-y-4">
        {errorMsg && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
          >
            {errorMsg}
          </div>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="link-url" required>
            URL
          </Label>
          <div className="flex items-center gap-2">
            <Input
              id="link-url"
              type="url"
              inputMode="url"
              autoFocus={!isEditing}
              placeholder="https://..."
              value={url}
              onChange={e => handleUrlChange(e.target.value)}
              onPaste={handleUrlInputPaste}
              className="flex-1 font-mono text-xs sm:text-sm"
              required
            />
            {!isEditing && (
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={handlePasteClipboard}
                className="shrink-0"
                aria-label="Paste URL from clipboard"
                title="Paste from clipboard"
              >
                <ClipboardPaste className="h-4 w-4" />
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="icon"
              disabled={!urlCheck?.valid || fetchingMeta}
              onClick={() => {
                if (urlCheck?.valid) {
                  lastFetchedUrlRef.current = urlCheck.normalizedUrl;
                  void fetchUrlMetadata(urlCheck.normalizedUrl, true);
                }
              }}
              className="shrink-0"
              aria-label="Auto-capture title and thumbnail"
              title="Fetch title & thumbnail from URL"
            >
              {fetchingMeta ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
            </Button>
          </div>
          {urlCheck && urlCheck.valid && !duplicateLink && (
            <p className="flex items-center gap-1.5 text-[11px] text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">
                {urlCheck.kindLabel} · {urlCheck.normalizedUrl}
              </span>
            </p>
          )}
          {duplicateLink && (
            <div className="flex items-center justify-between gap-2.5 rounded-xl border border-amber-500/30 bg-amber-50/70 px-3 py-2 text-xs text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
              <div className="flex min-w-0 items-center gap-2">
                <SquarePen className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                <span className="truncate">
                  {isEditing
                    ? 'Another saved link already uses this URL.'
                    : `Already saved in ${duplicateLink.collectionName}${
                        duplicateLink.collections && duplicateLink.collections.length > 1
                          ? ` +${duplicateLink.collections.length - 1}`
                          : ''
                      }.`}
                </span>
              </div>
              {onOpenExistingLink && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => switchToExistingLink(duplicateLink)}
                  className="h-7 shrink-0 rounded-full border-amber-500/40 bg-background px-2.5 text-[11px] font-medium text-foreground hover:bg-muted"
                >
                  Edit link
                </Button>
              )}
            </div>
          )}
          {urlCheck && !urlCheck.valid && (
            <p className="text-[11px] text-amber-600 dark:text-amber-400">{urlCheck.error}</p>
          )}
          {quickMode &&
            !isEditing &&
            !duplicateLink &&
            urlCheck?.valid &&
            (fetchingMeta || title.trim() || thumbnailUrl.trim()) && (
              <div className="flex items-center gap-2.5 rounded-xl border border-border bg-muted/40 p-2">
                {thumbnailUrl.trim() ? (
                  <LinkThumbnail
                    thumbnailUrl={thumbnailUrl}
                    title={title || 'Captured preview'}
                    sourceType={sourceType}
                    url={urlCheck.normalizedUrl}
                    compact
                    usePreviewProxy
                    className="h-10 w-14 shrink-0 rounded-lg border border-border bg-background"
                  />
                ) : (
                  <div className="flex h-10 w-14 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground">
                    {fetchingMeta ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <SourceTypeIcon sourceType={sourceType} className="h-4 w-4" />
                    )}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-medium text-foreground">
                    {fetchingMeta && !title.trim()
                      ? 'Capturing link details...'
                      : title.trim() || 'Thumbnail captured'}
                  </p>
                  {description.trim() && (
                    <p className="truncate text-[11px] text-muted-foreground">{description}</p>
                  )}
                </div>
              </div>
            )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="link-source">Source</Label>
            <Select
              value={sourceId ?? '__none__'}
              onValueChange={val => {
                if (val === '__new__') {
                  vaultActions?.openCreateSourceAndSelect(newSourceId => {
                    if (newSourceId) {
                      setSourceId(newSourceId);
                      setManualSourceChosen(true);
                    }
                  });
                  return;
                }
                if (val === '__none__') {
                  setSourceId(null);
                  setManualSourceChosen(true);
                  return;
                }
                setSourceId(val);
                setManualSourceChosen(true);
              }}
            >
              <SelectTrigger id="link-source">
                <SelectValue placeholder="Choose a source" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">
                  <span className="flex items-center gap-2 text-muted-foreground">
                    <Globe className="h-3.5 w-3.5 shrink-0" />
                    <span>No specific source</span>
                  </span>
                </SelectItem>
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
                {vaultActions && (
                  <>
                    <SelectSeparator />
                    <SelectItem value="__new__" className="font-medium text-foreground">
                      <span className="flex items-center gap-2">
                        <CircleFadingPlus className="h-3.5 w-3.5 shrink-0" />
                        <span>New source</span>
                      </span>
                    </SelectItem>
                  </>
                )}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="link-category">Category</Label>
            <Select
              value={sourceType}
              onValueChange={val => {
                setSourceType(val as SourceType);
                setManualTypeChosen(true);
              }}
            >
              <SelectTrigger id="link-category">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SOURCE_TYPE_OPTIONS.map(opt => (
                  <SelectItem key={opt.id} value={opt.id}>
                    <span className="flex items-center gap-2">
                      <SourceTypeIcon
                        sourceType={opt.id}
                        className="h-3.5 w-3.5 shrink-0 text-muted-foreground"
                      />
                      <span>{opt.label}</span>
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="link-collections" required>
            Collections
          </Label>
          <MultiSelect
            triggerId="link-collections"
            size="default"
            summaryFormat="first-plus"
            ariaLabel="Collections"
            options={collectionOptions}
            value={collectionIds}
            onChange={nextIds => {
              setCollectionIds(nextIds);
              if (nextIds.length > 0) setErrorMsg(null);
            }}
            placeholder="Choose collections"
            emptyText="No collections yet"
            footer={
              vaultActions ? (
                <button
                  type="button"
                  onClick={() =>
                    vaultActions.openCreateCollectionAndSelect(newCollectionId => {
                      if (newCollectionId) {
                        setCollectionIds(prev => Array.from(new Set([...prev, newCollectionId])));
                        setErrorMsg(null);
                      }
                    })
                  }
                  className="flex w-full cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs font-medium text-foreground transition-colors hover:bg-muted/70"
                >
                  <LibraryBig className="h-3.5 w-3.5 shrink-0" />
                  <span>New collection</span>
                </button>
              ) : undefined
            }
          />
          {selectedCollections.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {selectedCollections.map(col => (
                <span
                  key={col.id}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary/60 px-2.5 py-0.5 text-[11px] font-medium text-foreground"
                >
                  <span
                    className="h-1.5 w-1.5 shrink-0 rounded-full"
                    style={{ backgroundColor: col.color }}
                  />
                  <span className="max-w-36 truncate">{col.name}</span>
                  {selectedCollections.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setCollectionIds(prev => prev.filter(id => id !== col.id))}
                      aria-label={`Remove from ${col.name}`}
                      className="cursor-pointer rounded-full text-muted-foreground transition-colors hover:text-destructive"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </span>
              ))}
            </div>
          )}
        </div>

        {quickMode && !isEditing && (
          <div className="space-y-1.5">
            <Label htmlFor="quick-notes">Quick notes</Label>
            <Textarea
              id="quick-notes"
              rows={2}
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="Key takeaway..."
              className="min-h-18"
            />
          </div>
        )}

        {quickMode && !isEditing && (
          <div className="flex items-center justify-between pt-0.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowAdvanced(v => !v)}
              className="h-8 gap-1.5 text-xs"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>{showAdvanced ? 'Less options' : 'More options'}</span>
              <ChevronDown
                className={cn(
                  'h-3.5 w-3.5 transition-transform duration-200',
                  showAdvanced && 'rotate-180'
                )}
              />
            </Button>
          </div>
        )}

        {showAdvanced && (
          <div
            className={cn(
              'space-y-4',
              quickMode && !isEditing && 'border-t border-border/70 pt-3.5'
            )}
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="link-title">Title</Label>
                <Input
                  id="link-title"
                  placeholder="e.g. Prompt chaining pattern"
                  value={title}
                  onChange={e => {
                    titleEditedRef.current = true;
                    setTitle(e.target.value);
                  }}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="link-thumbnail">Thumbnail URL</Label>
                <Input
                  id="link-thumbnail"
                  type="url"
                  placeholder="https://..."
                  value={thumbnailUrl}
                  onChange={e => {
                    thumbEditedRef.current = true;
                    setThumbnailUrl(e.target.value);
                  }}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="link-tags">Tags</Label>
              <div
                onClick={() => tagInputRef.current?.focus()}
                className="flex min-h-9 w-full cursor-text flex-wrap items-center gap-1.5 rounded-[18px] border border-input bg-background px-3.5 py-1.5 text-sm shadow-2xs transition-colors focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/40"
              >
                {tags.map(tag => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 rounded-full border border-border bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground"
                  >
                    #{tag}
                    <button
                      type="button"
                      onClick={e => {
                        e.stopPropagation();
                        removeTag(tag);
                      }}
                      aria-label={`Remove tag ${tag}`}
                      className="rounded-full text-muted-foreground hover:text-destructive cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
                <input
                  ref={tagInputRef}
                  id="link-tags"
                  type="text"
                  placeholder={
                    tags.length === 0 ? 'agents, design, reading (Enter to add)' : 'Add tag...'
                  }
                  value={tagDraft}
                  onChange={handleTagChange}
                  onKeyDown={handleTagKeyDown}
                  onBlur={() => commitTagDraft()}
                  className="min-w-27.5 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
                />
              </div>
            </div>

            {(!quickMode || isEditing) && (
              <MarkdownNotesEditor
                id="link-notes"
                label={
                  <>
                    Notes <span className="font-normal text-muted-foreground">(Markdown)</span>
                  </>
                }
                value={notes}
                onChange={setNotes}
                minHeightClass="min-h-30"
              />
            )}
          </div>
        )}

        <DialogFooter className="flex-row items-center justify-between pt-1 sm:justify-between">
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => setIsFavorite(v => !v)}
              aria-label={isFavorite ? 'Remove from Favorites' : 'Add to Favorites'}
              title={isFavorite ? 'Favorited' : 'Add to Favorites'}
              className={cn(
                isFavorite &&
                  'border-rose-500/40 bg-rose-50 text-rose-600 hover:bg-rose-100 hover:text-rose-700 dark:bg-rose-500/15 dark:text-rose-400'
              )}
            >
              <Heart className={cn('h-4 w-4', isFavorite && 'fill-current')} />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => setIsPinned(v => !v)}
              aria-label={isPinned ? 'Unpin from collection' : 'Pin in collection'}
              title={isPinned ? 'Pinned to top of collection' : 'Pin to top of collection'}
              className={cn(
                isPinned &&
                  'border-amber-500/40 bg-amber-50 text-amber-600 hover:bg-amber-100 hover:text-amber-700 dark:bg-amber-500/15 dark:text-amber-400'
              )}
            >
              <Pin className={cn('h-4 w-4', isPinned && 'fill-current')} />
            </Button>
          </div>
          <div className="flex items-center gap-2">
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
                <>
                  <CircleFadingPlus className="h-4 w-4" />
                  Save link
                </>
              )}
            </Button>
          </div>
        </DialogFooter>
      </form>
    </>
  );
}

export function LinkFormModal({
  open,
  onOpenChange,
  collections,
  sources = [],
  editingLink,
  defaultCollectionId,
  quickMode = false,
  existingLinks,
  onOpenExistingLink,
  onSuccess,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  collections: Collection[];
  sources?: Source[];
  editingLink?: SavedLink | null;
  defaultCollectionId?: string;
  quickMode?: boolean;
  existingLinks?: SavedLink[];
  onOpenExistingLink?: (link: SavedLink) => void;
  onSuccess?: (id?: string) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        {open ? (
          <LinkFormModalInner
            key={`${editingLink?.id ?? 'new'}-${defaultCollectionId ?? 'default'}-${quickMode ? 'q' : 'f'}`}
            onClose={() => onOpenChange(false)}
            collections={collections}
            sources={sources}
            editingLink={editingLink}
            defaultCollectionId={defaultCollectionId}
            quickMode={quickMode}
            existingLinks={existingLinks}
            onOpenExistingLink={onOpenExistingLink}
            onSuccess={onSuccess}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
