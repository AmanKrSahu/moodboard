'use client';

import * as React from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Check, LibraryBig, Loader2, Pipette, Search, X } from 'lucide-react';
import { toast } from '@/components/ui/toast';
import { collectionSchema, type CollectionInput } from '@/lib/validations/collection';
import { useCollectionMutations } from '@/hooks/api/use-vault';
import type { Collection } from '@/types';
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
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Textarea } from '@/components/ui/textarea';
import {
  CollectionIcon,
  FEATURED_COLLECTION_ICONS,
  LUCIDE_ICON_NAMES,
  normalizeLucideIconName,
} from '@/components/collections/collection-icon';

const COLOR_PRESETS = [
  '#6366F1',
  '#8B5CF6',
  '#0EA5E9',
  '#10B981',
  '#F59E0B',
  '#EC4899',
  '#EF4444',
  '#64748B',
] as const;

const INITIAL_VISIBLE_ICONS = 35;

function CollectionFormModalInner({
  onClose,
  editingCollection,
  onSuccess,
}: {
  onClose: () => void;
  editingCollection?: Collection | null;
  onSuccess?: (id?: string) => void;
}) {
  const { createCollection, updateCollection } = useCollectionMutations();
  const isEditing = Boolean(editingCollection);
  const isBuiltIn = editingCollection?.name.trim().toLowerCase() === 'uncategorized';

  const [iconPickerOpen, setIconPickerOpen] = React.useState(false);
  const [iconQuery, setIconQuery] = React.useState('');
  const [iconLimit, setIconLimit] = React.useState(INITIAL_VISIBLE_ICONS);

  const form = useForm<CollectionInput>({
    resolver: zodResolver(collectionSchema),
    defaultValues: {
      name: editingCollection?.name ?? '',
      description: editingCollection?.description ?? '',
      icon: normalizeLucideIconName(editingCollection?.icon),
      color: editingCollection?.color ?? '#6366F1',
    },
  });

  const selectedColor = useWatch({ control: form.control, name: 'color' });
  const selectedIcon = normalizeLucideIconName(useWatch({ control: form.control, name: 'icon' }));

  const isCustomColor = !COLOR_PRESETS.some(
    preset => preset.toLowerCase() === selectedColor.toLowerCase()
  );

  const matchingIcons = React.useMemo(() => {
    const q = iconQuery.trim().toLowerCase();
    if (!q) {
      const featuredSet = new Set<string>(FEATURED_COLLECTION_ICONS);
      const rest = LUCIDE_ICON_NAMES.filter(name => !featuredSet.has(name));
      return [...FEATURED_COLLECTION_ICONS, ...rest];
    }
    return LUCIDE_ICON_NAMES.filter(name => name.toLowerCase().includes(q));
  }, [iconQuery]);

  const visibleIcons = React.useMemo(() => {
    const slice = matchingIcons.slice(0, iconLimit);
    if (selectedIcon && !slice.includes(selectedIcon) && matchingIcons.includes(selectedIcon)) {
      return [selectedIcon, ...slice.slice(0, Math.max(0, iconLimit - 1))];
    }
    return slice;
  }, [matchingIcons, iconLimit, selectedIcon]);

  const onSubmit = async (values: CollectionInput) => {
    try {
      const payload: CollectionInput = {
        ...values,
        name: isBuiltIn && editingCollection ? editingCollection.name : values.name,
        icon: normalizeLucideIconName(values.icon),
      };

      if (isEditing && editingCollection) {
        await updateCollection(editingCollection.id, payload);
        toast.success('Collection updated');
        onClose();
        onSuccess?.(editingCollection.id);
        return;
      }

      const res = await createCollection(payload);
      toast.success(`Created "${values.name}"`);
      onClose();
      onSuccess?.(res.data?.id);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to save collection.');
    }
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>{isEditing ? 'Edit collection' : 'New collection'}</DialogTitle>
        <DialogDescription>Group related links in one place.</DialogDescription>
      </DialogHeader>

      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="collection-name" required>
            Name
          </Label>
          <div className="flex items-center gap-2">
            <Popover modal open={iconPickerOpen} onOpenChange={setIconPickerOpen}>
              <PopoverTrigger asChild>
                <Button
                  id="collection-icon-trigger"
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label="Choose collection icon"
                  title="Choose icon"
                  className="shrink-0"
                >
                  <CollectionIcon
                    name={selectedIcon}
                    className="h-4 w-4 shrink-0"
                    style={{ color: selectedColor }}
                  />
                </Button>
              </PopoverTrigger>
              <PopoverContent align="start" className="w-74 space-y-2.5 p-3">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    type="search"
                    value={iconQuery}
                    onChange={e => {
                      setIconQuery(e.target.value);
                      setIconLimit(INITIAL_VISIBLE_ICONS);
                    }}
                    placeholder="Search icons..."
                    className="h-8 pl-8 pr-7 text-xs"
                  />
                  {iconQuery && (
                    <button
                      type="button"
                      onClick={() => {
                        setIconQuery('');
                        setIconLimit(INITIAL_VISIBLE_ICONS);
                      }}
                      aria-label="Clear icon search"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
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
                        const active = selectedIcon === iconName;
                        return (
                          <button
                            key={iconName}
                            type="button"
                            onClick={() => {
                              form.setValue('icon', iconName);
                              setIconPickerOpen(false);
                            }}
                            aria-label={`Select ${iconName} icon`}
                            title={iconName}
                            className={cn(
                              'flex h-8 w-full items-center justify-center rounded-lg transition-colors cursor-pointer',
                              active
                                ? 'bg-accent text-foreground ring-1 ring-border'
                                : 'text-muted-foreground hover:bg-accent/70 hover:text-foreground'
                            )}
                          >
                            <CollectionIcon
                              name={iconName}
                              className="h-4 w-4"
                              style={active ? { color: selectedColor } : undefined}
                            />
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
              id="collection-name"
              autoFocus={!isBuiltIn}
              disabled={isBuiltIn}
              placeholder="e.g. Design Systems, AI Workflows"
              className="flex-1"
              {...form.register('name')}
            />
          </div>
          {isBuiltIn && (
            <p className="text-[11px] text-muted-foreground">
              Built-in default collection name cannot be changed or deleted.
            </p>
          )}
          {form.formState.errors.name && (
            <p className="text-xs text-red-600 dark:text-red-400">
              {form.formState.errors.name.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="collection-description">Description</Label>
          <Textarea
            id="collection-description"
            rows={2}
            placeholder="What kinds of links belong here?"
            className="min-h-17"
            {...form.register('description')}
          />
          {form.formState.errors.description && (
            <p className="text-xs text-red-600 dark:text-red-400">
              {form.formState.errors.description.message}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 pt-0.5">
          <Label className="shrink-0">Color</Label>
          <div className="flex flex-wrap items-center justify-end gap-1.5">
            {COLOR_PRESETS.map(hex => {
              const active = selectedColor.toLowerCase() === hex.toLowerCase();
              return (
                <button
                  key={hex}
                  type="button"
                  onClick={() => form.setValue('color', hex, { shouldValidate: true })}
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
            {isCustomColor && (
              <span
                aria-label={`Selected custom color ${selectedColor}`}
                className="flex h-5 w-5 items-center justify-center rounded-full"
                style={{ backgroundColor: selectedColor }}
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
                aria-label="Custom collection color"
                value={selectedColor}
                onChange={e => form.setValue('color', e.target.value, { shouldValidate: true })}
                className="sr-only"
              />
            </label>
          </div>
        </div>

        <DialogFooter className="pt-1">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : isEditing ? (
              'Save'
            ) : (
              <>
                <LibraryBig className="h-4 w-4" />
                Create
              </>
            )}
          </Button>
        </DialogFooter>
      </form>
    </>
  );
}

export function CollectionFormModal({
  open,
  onOpenChange,
  editingCollection,
  onSuccess,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingCollection?: Collection | null;
  onSuccess?: (id?: string) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-110">
        {open ? (
          <CollectionFormModalInner
            key={editingCollection?.id ?? 'new'}
            onClose={() => onOpenChange(false)}
            editingCollection={editingCollection}
            onSuccess={onSuccess}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
