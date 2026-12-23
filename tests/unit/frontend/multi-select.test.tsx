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

  it('supports compact dots-count summary and search filtering for many options', () => {
    const onChange = vi.fn();
    const options = [
      { value: 'c1', label: 'Finance', color: '#F59E0B' },
      { value: 'c2', label: 'Design', color: '#6366F1' },
      { value: 'c3', label: 'Engineering', color: '#10B981' },
      { value: 'c4', label: 'Health', color: '#EF4444' },
      { value: 'c5', label: 'Travel', color: '#0EA5E9' },
      { value: 'c6', label: 'Books', color: '#8B5CF6' },
    ];

    render(
      <MultiSelect
        options={options}
        value={['c1', 'c2', 'c3']}
        onChange={onChange}
        placeholder="Choose collections"
        summaryFormat="dots-count"
        minSelected={1}
        searchable
        searchPlaceholder="Filter collections..."
      />
    );

    const trigger = screen.getByRole('combobox', { name: 'Choose collections' });
    expect(trigger).toHaveTextContent('3 selected');
    expect(trigger).toHaveAttribute('title', 'Finance, Design, Engineering');

    fireEvent.click(trigger);
    expect(screen.queryByRole('button', { name: 'Clear' })).not.toBeInTheDocument();

    const searchInput = screen.getByPlaceholderText('Filter collections...');
    fireEvent.change(searchInput, { target: { value: 'trav' } });
    expect(screen.getByRole('option', { name: 'Travel' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Finance' })).not.toBeInTheDocument();
  });

  it('closes on outside click and Escape key without dismissing parent containers', () => {
    const parentKeyDown = vi.fn();
    const options = [
      { value: 'a', label: 'Alpha' },
      { value: 'b', label: 'Beta' },
    ];

    render(
      <div onKeyDown={parentKeyDown}>
        <button type="button">Outside target</button>
        <MultiSelect options={options} value={[]} onChange={vi.fn()} placeholder="Pick items" />
      </div>
    );

    const trigger = screen.getByRole('combobox', { name: 'Pick items' });
    fireEvent.click(trigger);
    expect(screen.getByRole('listbox')).toBeInTheDocument();

    // Clicking inside keeps it open
    fireEvent.pointerDown(screen.getByRole('option', { name: 'Alpha' }));
    expect(screen.getByRole('listbox')).toBeInTheDocument();

    // Clicking outside closes it
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Outside target' }));
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();

    // Reopen and close via Escape without bubbling to parent
    fireEvent.click(trigger);
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(parentKeyDown).not.toHaveBeenCalled();

    // Reopen and close via mousedown outside
    fireEvent.click(trigger);
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    fireEvent.mouseDown(screen.getByRole('button', { name: 'Outside target' }));
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('renders menu as a fixed floating portal overlay without expanding parent layout', () => {
    const options = [
      { value: 'high', label: 'High' },
      { value: 'medium', label: 'Medium' },
      { value: 'low', label: 'Low' },
    ];

    render(
      <div data-testid="wrapper">
        <MultiSelect options={options} value={[]} onChange={vi.fn()} placeholder="All priorities" />
      </div>
    );

    const wrapper = screen.getByTestId('wrapper');
    fireEvent.click(screen.getByRole('combobox', { name: 'All priorities' }));

    const menu = document.body.querySelector('[data-multi-select-menu="true"]');
    expect(menu).toBeInTheDocument();
    expect(menu?.className).toContain('fixed');
    expect(wrapper.contains(menu)).toBe(false);
  });
});
