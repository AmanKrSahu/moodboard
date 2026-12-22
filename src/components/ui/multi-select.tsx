'use client';

import * as React from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface MultiSelectOption {
  value: string;
  label: string;
  icon?: React.ReactNode;
  color?: string;
}

export interface MultiSelectProps {
  options: MultiSelectOption[];
  value: string[];
  onChange: (value: string[]) => void;
  placeholder: string;
  emptyText?: string;
  className?: string;
  ariaLabel?: string;
  triggerId?: string;
  size?: 'sm' | 'default';
  minSelected?: number;
  summaryFormat?: 'count' | 'first-plus' | 'dots-count';
  searchable?: boolean;
  searchPlaceholder?: string;
  footer?: React.ReactNode;
}

/**
 * Compact multi-select dropdown designed for filter popovers and dialogs without nested portal conflicts.
 */
export function MultiSelect({
  options,
  value,
  onChange,
  placeholder,
  emptyText = 'No options available',
  className,
  ariaLabel,
  triggerId,
  size = 'sm',
  minSelected = 0,
  summaryFormat = 'count',
  searchable = false,
  searchPlaceholder = 'Filter...',
  footer,
}: MultiSelectProps) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState('');
  const listboxId = React.useId();

  const selectedOptions = React.useMemo(
    () => options.filter(opt => value.includes(opt.value)),
    [options, value]
  );

  const visibleOptions = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(opt => opt.label.toLowerCase().includes(q));
  }, [options, query]);

  const showSearch = searchable && options.length > 5;
  const selectedTooltip =
    selectedOptions.length > 0 ? selectedOptions.map(opt => opt.label).join(', ') : undefined;

  const toggleValue = (optionValue: string) => {
    if (value.includes(optionValue)) {
      if (value.length <= minSelected) return;
      onChange(value.filter(v => v !== optionValue));
    } else {
      onChange([...value, optionValue]);
    }
  };

  return (
    <div className={cn('w-full min-w-0', className)}>
      <button
        id={triggerId}
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-label={ariaLabel ?? placeholder}
        title={selectedTooltip}
        onClick={() => {
          setOpen(prev => {
            if (prev) setQuery('');
            return !prev;
          });
        }}
        className={cn(
          'flex w-full min-w-0 items-center justify-between gap-2 rounded-full border border-input bg-background text-foreground shadow-2xs transition-colors hover:bg-muted/30 focus:outline-none focus:ring-2 focus:ring-ring/40 focus:border-ring cursor-pointer',
          size === 'default' ? 'h-9 px-3.5 text-sm' : 'h-8 px-3 text-xs'
        )}
      >
        <span className="flex min-w-0 flex-1 items-center gap-2 text-left">
          {selectedOptions.length === 0 ? (
            <span className="truncate text-muted-foreground">{placeholder}</span>
          ) : selectedOptions.length === 1 ? (
            <>
              {selectedOptions[0].icon && (
                <span className="shrink-0">{selectedOptions[0].icon}</span>
              )}
              <span className="truncate">{selectedOptions[0].label}</span>
            </>
          ) : summaryFormat === 'dots-count' ? (
            <span className="flex min-w-0 items-center gap-2">
              {selectedOptions.some(opt => opt.color) && (
                <span aria-hidden="true" className="flex shrink-0 items-center -space-x-1">
                  {selectedOptions.slice(0, 4).map(opt => (
                    <span
                      key={opt.value}
                      className="h-2.5 w-2.5 rounded-full ring-2 ring-background"
                      style={{ backgroundColor: opt.color ?? '#64748B' }}
                    />
                  ))}
                </span>
              )}
              <span className="truncate font-medium tabular-nums">
                {selectedOptions.length} selected
              </span>
            </span>
          ) : (
            <span className="truncate font-medium">
              {summaryFormat === 'first-plus'
                ? `${selectedOptions[0].label} +${selectedOptions.length - 1}`
                : `${selectedOptions.length} selected`}
            </span>
          )}
        </span>

        <ChevronDown
          className={cn(
            'h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform duration-200',
            open && 'rotate-180'
          )}
        />
      </button>

      {open && (
        <div className="mt-1.5 rounded-xl border border-border bg-background p-1 shadow-sm">
          {showSearch && (
            <div className="relative mb-1 px-0.5 pt-0.5">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3 w-3 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                className="h-7 w-full rounded-lg border border-border/70 bg-muted/30 pl-7 pr-6 text-xs text-foreground outline-none placeholder:text-muted-foreground focus:border-ring"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear filter"
                  className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer text-muted-foreground hover:text-foreground"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
          )}

          {selectedOptions.length > 0 && (
            <div className="flex items-center justify-between border-b border-border/60 px-2 py-1 text-[11px] text-muted-foreground">
              <span className="tabular-nums">{selectedOptions.length} selected</span>
              {minSelected === 0 && (
                <button
                  type="button"
                  onClick={() => onChange([])}
                  className="font-medium text-foreground underline-offset-4 hover:underline cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
          )}

          {visibleOptions.length === 0 ? (
            <p className="px-2 py-2 text-center text-xs text-muted-foreground">
              {options.length === 0 ? emptyText : 'No matching options'}
            </p>
          ) : (
            <div
              id={listboxId}
              role="listbox"
              aria-multiselectable="true"
              aria-label={ariaLabel ?? placeholder}
              onWheelCapture={e => e.stopPropagation()}
              className="no-scrollbar max-h-44 overflow-y-auto p-0.5 space-y-0.5"
            >
              {visibleOptions.map(option => {
                const checked = value.includes(option.value);
                const disableUncheck = checked && value.length <= minSelected;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="option"
                    aria-selected={checked}
                    disabled={disableUncheck}
                    onClick={() => toggleValue(option.value)}
                    className={cn(
                      'flex w-full min-w-0 items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs transition-colors hover:bg-muted/70 cursor-pointer disabled:cursor-not-allowed disabled:opacity-60',
                      checked && 'bg-muted/50 font-medium text-foreground'
                    )}
                  >
                    <span
                      className={cn(
                        'flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-sm border transition-colors',
                        checked
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-input bg-background'
                      )}
                    >
                      {checked && <Check className="h-2.5 w-2.5" />}
                    </span>
                    {option.icon && <span className="shrink-0">{option.icon}</span>}
                    <span className="min-w-0 flex-1 truncate">{option.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          {footer && <div className="mt-1 border-t border-border/60 pt-1">{footer}</div>}
        </div>
      )}
    </div>
  );
}
