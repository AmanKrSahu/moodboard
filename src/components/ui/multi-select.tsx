'use client';

import * as React from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface MultiSelectOption {
  value: string;
  label: string;
  icon?: React.ReactNode;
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
  summaryFormat?: 'count' | 'first-plus';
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
  footer,
}: MultiSelectProps) {
  const [open, setOpen] = React.useState(false);
  const listboxId = React.useId();

  const selectedOptions = React.useMemo(
    () => options.filter(opt => value.includes(opt.value)),
    [options, value]
  );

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
        onClick={() => setOpen(prev => !prev)}
        className={cn(
          'flex w-full min-w-0 items-center justify-between gap-2 rounded-full border border-input bg-background text-foreground shadow-2xs transition-colors hover:bg-muted/30 focus:outline-none focus:ring-2 focus:ring-ring/40 focus:border-ring cursor-pointer',
          size === 'default' ? 'h-9 px-3.5 text-sm' : 'h-8 px-3 text-xs'
        )}
      >
        <span className="flex min-w-0 flex-1 items-center gap-1.5 text-left">
          {selectedOptions.length === 0 ? (
            <span className="truncate text-muted-foreground">{placeholder}</span>
          ) : selectedOptions.length === 1 ? (
            <>
              {selectedOptions[0].icon && (
                <span className="shrink-0">{selectedOptions[0].icon}</span>
              )}
              <span className="truncate">{selectedOptions[0].label}</span>
            </>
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

          {options.length === 0 ? (
            <p className="px-2 py-2 text-center text-xs text-muted-foreground">{emptyText}</p>
          ) : (
            <div
              id={listboxId}
              role="listbox"
              aria-multiselectable="true"
              aria-label={ariaLabel ?? placeholder}
              onWheelCapture={e => e.stopPropagation()}
              className="no-scrollbar max-h-44 overflow-y-auto p-0.5 space-y-0.5"
            >
              {options.map(option => {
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
                        'flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-[4px] border transition-colors',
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
