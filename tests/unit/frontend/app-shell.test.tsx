import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { SIDEBAR_NAV_GROUPS } from '@/constants/navigation.constant';

let mockPathname = '/dashboard';

vi.mock('next/navigation', () => ({
  usePathname: () => mockPathname,
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

vi.mock('next-themes', () => ({
  useTheme: () => ({
    theme: 'light',
    resolvedTheme: 'light',
    setTheme: vi.fn(),
  }),
}));

vi.mock('@/lib/auth/auth-client', () => ({
  useSession: () => ({ data: null }),
  signOut: vi.fn(),
}));

vi.mock('@/components/vault/vault-action-context', () => ({
  useVaultActions: () => ({
    collections: [],
    projects: [],
  }),
}));

import { AppShell } from '@/components/layout/app-shell';

const mockUser = {
  id: 'u1',
  name: 'Test User',
  email: 'test@example.com',
  createdAt: '2026-12-01T00:00:00.000Z',
};

describe('AppShell navigation', () => {
  beforeEach(() => {
    mockPathname = '/dashboard';
  });

  it('removes Favorites from sidebar navigation and places a Favorites icon link beside the theme toggle in the navbar', () => {
    expect(
      SIDEBAR_NAV_GROUPS.flatMap(group => group.items).some(item => item.href === '/favorites')
    ).toBe(false);

    render(
      <AppShell user={mockUser}>
        <div>Page content</div>
      </AppShell>
    );

    const sidebarNav = screen.getByRole('navigation', { name: 'Main navigation' });
    expect(within(sidebarNav).queryByRole('link', { name: 'Favorites' })).not.toBeInTheDocument();
    expect(within(sidebarNav).getByRole('link', { name: 'Projects' })).toHaveAttribute(
      'href',
      '/projects'
    );

    const header = screen.getByRole('banner');
    const favoritesLink = within(header).getByRole('link', { name: 'Favorites' });
    const themeToggle = within(header).getByRole('button', { name: /switch to dark mode/i });

    expect(favoritesLink).toHaveAttribute('href', '/favorites');
    expect(favoritesLink).not.toHaveAttribute('aria-current', 'page');
    expect(favoritesLink.parentElement).toBe(themeToggle.parentElement);
  });

  it('marks the navbar Favorites icon link as active on /favorites', () => {
    mockPathname = '/favorites';

    render(
      <AppShell user={mockUser}>
        <div>Favorites content</div>
      </AppShell>
    );

    const header = screen.getByRole('banner');
    const favoritesLink = within(header).getByRole('link', { name: 'Favorites' });
    expect(favoritesLink).toHaveAttribute('aria-current', 'page');
  });
});
