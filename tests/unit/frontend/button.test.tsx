import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Button } from '@/components/ui/button';

describe('Button component', () => {
  it('renders with rounded-full styling by default', () => {
    render(<Button>Save Reel</Button>);
    const button = screen.getByRole('button', { name: /save reel/i });
    expect(button).toBeInTheDocument();
    expect(button.className).toContain('rounded-full');
  });

  it('renders destructive variant', () => {
    render(<Button variant="destructive">Delete</Button>);
    const button = screen.getByRole('button', { name: /delete/i });
    expect(button).toBeInTheDocument();
  });
});
