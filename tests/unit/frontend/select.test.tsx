import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

describe('Select component bounds & truncation', () => {
  it('constrains SelectContent width to the trigger and available viewport width', () => {
    render(
      <Select defaultOpen>
        <SelectTrigger>
          <SelectValue placeholder="Choose option" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="long">
            A very long saved link title that should truncate instead of overflowing the modal
          </SelectItem>
        </SelectContent>
      </Select>
    );

    const trigger = screen.getByRole('combobox', { hidden: true });
    expect(trigger.className).toContain('min-w-0');
    expect(trigger.className).toContain('[&>span]:truncate');

    const listbox = screen.getByRole('listbox');
    expect(listbox.className).toContain('w-[var(--radix-select-trigger-width)]');
    expect(listbox.className).toContain('max-w-[var(--radix-select-content-available-width)]');

    const option = screen.getByRole('option');
    expect(option.className).toContain('min-w-0');
    expect(option.className).toContain('[&>span:last-child]:truncate');
  });
});
