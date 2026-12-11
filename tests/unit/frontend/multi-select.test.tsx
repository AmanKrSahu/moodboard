import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MultiSelect } from '@/components/ui/multi-select';

describe('MultiSelect component', () => {
  it('supports toggling multiple values, displays selection count, and clears selections', () => {
    const onChange = vi.fn();
    const options = [
      { value: 'video', label: 'Video' },
      { value: 'post', label: 'Post' },
      { value: 'reading', label: 'Reading' },
    ];

    const { rerender } = render(
      <MultiSelect options={options} value={[]} onChange={onChange} placeholder="All categories" />
    );

    const trigger = screen.getByRole('combobox', { name: 'All categories' });
    expect(trigger).toHaveTextContent('All categories');

    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole('option', { name: 'Video' }));
    expect(onChange).toHaveBeenCalledWith(['video']);

    rerender(
      <MultiSelect
        options={options}
        value={['video']}
        onChange={onChange}
        placeholder="All categories"
      />
    );
    expect(trigger).toHaveTextContent('Video');

    fireEvent.click(screen.getByRole('option', { name: 'Reading' }));
    expect(onChange).toHaveBeenCalledWith(['video', 'reading']);

    rerender(
      <MultiSelect
        options={options}
        value={['video', 'reading']}
        onChange={onChange}
        placeholder="All categories"
      />
    );
    expect(trigger).toHaveTextContent('2 selected');

    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(onChange).toHaveBeenCalledWith([]);
  });
});
