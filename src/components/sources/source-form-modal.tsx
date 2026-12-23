'use client';

import * as React from 'react';
import { Check, Loader2, Pipette, Search, X } from 'lucide-react';
import { toast } from '@/components/ui/toast';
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
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  CollectionIcon,
  FEATURED_COLLECTION_ICONS,
  LUCIDE_ICON_NAMES,
  normalizeLucideIconName,
} from '@/components/collections/collection-icon';
import { useSourceMutations } from '@/hooks/api/use-vault';
import type { Source } from '@/types';
import { cn } from '@/lib/utils';

const COLOR_PRESETS = [
  '#6366F1',
  '#8B5CF6',
  '#0EA5E9',
  '#10B981',
  '#F59E0B',
  '#EC4899',
  '#EF4444',
  '#64748B',
];

const INITIAL_VISIBLE_ICONS = 35;

interface SourceFormModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingSource?: Source | null;
  onSuccess?: (createdId?: string) => void;
}

function SourceFormModalInner({
  onClose,
  editingSource,
  onSuccess,
}: {
  onClose: () => void;
  editingSource?: Source | null;
  onSuccess?: (createdId?: string) => void;
}) {
  const { createSource, updateSource } = useSourceMutations();
  const isEditing = Boolean(editingSource);

  const [name, setName] = React.useState(editingSource?.name ?? '');
  const [domains, setDomains] = React.useState(editingSource?.domains ?? '');
  const [icon, setIcon] = React.useState(
    editingSource ? normalizeLucideIconName(editingSource.icon) : 'Globe'
  );
  const [iconQuery, setIconQuery] = React.useState('');
  const [iconLimit, setIconLimit] = React.useState(INITIAL_VISIBLE_ICONS);
  const [iconPopoverOpen, setIconPopoverOpen] = React.useState(false);
  const [color, setColor] = React.useState(editingSource?.color ?? COLOR_PRESETS[0]);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState('');

  const matchingIcons = React.useMemo(() => {
    const query = iconQuery.trim().toLowerCase();
    if (!query) {
      const rest = LUCIDE_ICON_NAMES.filter(
        item =>
          !FEATURED_COLLECTION_ICONS.includes(item as (typeof FEATURED_COLLECTION_ICONS)[number])
      );
      return [...FEATURED_COLLECTION_ICONS, ...rest];
    }
    return LUCIDE_ICON_NAMES.filter(item => item.toLowerCase().includes(query));
  }, [iconQuery]);

  const visibleIcons = React.useMemo(
    () => matchingIcons.slice(0, iconQuery.trim() ? 70 : iconLimit),
    [matchingIcons, iconQuery, iconLimit]
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError('Source name is required.');
      return;
    }

    setSubmitting(true);
    setError('');

    const payload = {
      name: name.trim(),
      domains: domains.trim(),
      icon: icon || 'Globe',
      color,
    };

    try {
      if (isEditing && editingSource) {
        const res = await updateSource(editingSource.id, payload);
        if (!res.success) {
          setError(res.error ?? 'Failed to update source.');
          return;
        }
        toast.success('Source updated.');
        onSuccess?.(editingSource.id);
      } else {
        const res = await createSource(payload);
        if (!res.success) {
          setError(res.error ?? 'Failed to create source.');
          return;
        }
        toast.success('Source created.');
        onSuccess?.(res.data?.id);
      }
      onClose();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <DialogHeader className="border-b border-border pb-3.5">
        <DialogTitle>{isEditing ? 'Edit source' : 'New source'}</DialogTitle>
        <DialogDescription>
          {isEditing
            ? 'Update source details and matching domains.'
            : 'Add a platform or publication so links auto-tag cleanly.'}
        </DialogDescription>
      </DialogHeader>

      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2 text-xs text-destructive">
            {error}
          </div>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="source-name" required>
            Name
          </Label>
          <div className="flex items-center gap-2">
            <Popover
              modal
              open={iconPopoverOpen}
              onOpenChange={next => {
                setIconPopoverOpen(next);
                if (!next) {
                  setIconQuery('');
                  setIconLimit(INITIAL_VISIBLE_ICONS);
                }
              }}
            >
              <PopoverTrigger asChild>
                <button
                  type="button"
                  aria-label="Choose source icon"
                  title="Choose icon"
                  className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 bg-background transition-colors hover:bg-muted/50"
                  style={{ borderColor: color }}
                >
                  <CollectionIcon name={icon} className="h-4 w-4" style={{ color }} />
                </button>
              </PopoverTrigger>
              <PopoverContent align="start" sideOffset={6} className="no-scrollbar w-78 p-2.5">
                <div className="relative mb-2">
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={iconQuery}
                    onChange={e => setIconQuery(e.target.value)}
                    placeholder="Search icons..."
                    className="h-8 pl-8 pr-7 text-xs"
                  />
                  {iconQuery && (
                    <button
                      type="button"
                      onClick={() => setIconQuery('')}
                      aria-label="Clear icon search"
                      className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer text-muted-foreground hover:text-foreground"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {visibleIcons.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-border py-4 text-center text-xs text-muted-foreground">
                    No icons match &ldquo;{iconQuery}&rdquo;.
                  </p>
                ) : (
                  <div
                    onWheelCapture={e => e.stopPropagation()}
                    className="no-scrollbar max-h-48 space-y-2 overflow-y-auto"
                  >
                    <div className="grid grid-cols-7 gap-1">
                      {visibleIcons.map(iconName => {
                        const active = normalizeLucideIconName(icon) === iconName;
                        return (
                          <button
                            key={iconName}
                            type="button"
                            onClick={() => {
                              setIcon(iconName);
                              setIconPopoverOpen(false);
                            }}
                            title={iconName}
                            aria-label={`Select ${iconName} icon`}
                            className={cn(
                              'flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border transition-colors',
                              active
                                ? 'border-foreground bg-foreground text-background'
                                : 'border-transparent text-foreground/80 hover:bg-muted'
                            )}
                          >
                            <CollectionIcon name={iconName} className="h-4 w-4" />
                          </button>
                        );
                      })}
                    </div>

                    {matchingIcons.length > visibleIcons.length && (
                      <div className="flex justify-center pt-0.5">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-7 text-xs"
                          onClick={() => setIconLimit(prev => prev + 63)}
                        >
                          Show more ({matchingIcons.length - visibleIcons.length} remaining)
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </PopoverContent>
            </Popover>

            <Input
              id="source-name"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. YouTube, Instagram, Substack"
              required
              maxLength={50}
              className="flex-1"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="source-domains">Official domain(s)</Label>
          <Input
            id="source-domains"
            value={domains}
            onChange={e => setDomains(e.target.value)}
            placeholder="e.g. youtube.com, youtu.be"
            maxLength={240}
          />
          <p className="text-[11px] text-muted-foreground">
            Optional comma-separated official domains used to auto-match pasted links.
          </p>
        </div>

        <div className="flex items-center justify-between gap-3 pt-0.5">
          <Label className="shrink-0">Color</Label>
          <div className="flex flex-wrap items-center justify-end gap-1.5">
            {COLOR_PRESETS.map(hex => {
              const active = color.toLowerCase() === hex.toLowerCase();
              return (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setColor(hex)}
                  aria-label={`Select color ${hex}`}
                  className="flex h-5 w-5 items-center justify-center rounded-full transition-transform hover:scale-110 cursor-pointer"
                  style={{ backgroundColor: hex }}
                >
                  {active && (
                    <Check className="h-3 w-3 stroke-[2.5] text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.35)]" />
                  )}
                </button>
              );
            })}
            {!COLOR_PRESETS.some(hex => hex.toLowerCase() === color.toLowerCase()) && (
              <span
                aria-label={`Selected custom color ${color}`}
                className="flex h-5 w-5 items-center justify-center rounded-full"
                style={{ backgroundColor: color }}
              >
                <Check className="h-3 w-3 stroke-[2.5] text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.4)]" />
              </span>
            )}
            <label
              className="relative flex h-5 w-5 cursor-pointer items-center justify-center rounded-full border border-dashed border-border bg-background text-muted-foreground transition-transform hover:scale-110 hover:border-foreground hover:text-foreground"
              title="Pick custom color"
            >
              <Pipette className="h-3 w-3" />
              <input
                type="color"
                aria-label="Custom source color"
                value={color}
                onChange={e => setColor(e.target.value)}
                className="sr-only"
              />
            </label>
          </div>
        </div>

        <DialogFooter className="pt-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {isEditing ? 'Save changes' : 'Create source'}
          </Button>
        </DialogFooter>
      </form>
    </>
  );
}

export function SourceFormModal({
  open,
  onOpenChange,
  editingSource,
  onSuccess,
}: SourceFormModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="no-scrollbar sm:max-w-110">
        {open ? (
          <SourceFormModalInner
            key={editingSource?.id ?? 'new'}
            onClose={() => onOpenChange(false)}
            editingSource={editingSource}
            onSuccess={onSuccess}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
