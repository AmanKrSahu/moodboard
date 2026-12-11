import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { DashboardData, SavedLink } from '@/types';

const longTitle =
  'Dylan Vaughn on Instagram: "S.I about to give us 11D, even though we’re only wired for 3D."';

const mockLink: SavedLink = {
  id: 'link-1',
  userId: 'u1',
  collectionId: 'col-1',
  collectionName: 'Scientific Theory',
  collectionColor: '#F59E0B',
  collectionIcon: 'Lightbulb',
  sourceId: 'src-ig',
  sourceName: 'Instagram',
  sourceIcon: 'Camera',
  sourceColor: '#EC4899',
  url: 'https://www.instagram.com/reel/example',
  sourceType: 'video',
  platform: 'instagram',
  title: longTitle,
  description: null,
  thumbnailUrl: null,
  notes: null,
  isFavorite: false,
  isPinned: false,
  tags: [],
  tasks: [],
  createdAt: '2026-12-07T00:00:00.000Z',
  updatedAt: '2026-12-07T00:00:00.000Z',
};

const mockDashboardData: DashboardData = {
  stats: {
    totalLinks: 1,
    favoriteLinks: 0,
    pinnedLinks: 0,
    unannotatedLinks: 1,
    totalCollections: 1,
    pendingTasks: 0,
    completedTasks: 0,
    overdueTasks: 0,
    dueSoonTasks: 0,
  },
  categoryCounts: { video: 1, post: 0, reading: 0 },
  topSources: [
    {
      id: 'src-ig',
      name: 'Instagram',
      icon: 'Camera',
      color: '#EC4899',
      count: 1,
    },
  ],
  collections: [
    {
      id: 'col-1',
      userId: 'u1',
      name: 'Scientific Theory',
      description: null,
      icon: 'Lightbulb',
      color: '#F59E0B',
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z',
      itemCount: 1,
      sourceCounts: { video: 1, post: 0, reading: 0 },
    },
  ],
  recentlySavedLinks: [mockLink],
  actionTasks: [],
};

vi.mock('@/components/vault/vault-action-context', () => ({
  useVaultActions: () => ({
    openQuickCapture: vi.fn(),
    openCreateCollection: vi.fn(),
    openCreateTask: vi.fn(),
    openEditTask: vi.fn(),
  }),
}));

vi.mock('@/hooks/api/use-vault', () => ({
  useDashboardQuery: (initialData: DashboardData) => ({
    data: { success: true, data: initialData },
  }),
  useLinksQuery: (initialLinks: SavedLink[]) => ({ data: { success: true, data: initialLinks } }),
  useTasksQuery: () => ({ data: { success: true, data: [] } }),
  useTaskMutations: () => ({ updateTaskStatus: vi.fn() }),
}));

import { DashboardClient } from '@/components/dashboard/dashboard-client';

describe('DashboardClient mobile bounds', () => {
  it('constrains Recent Links and Action Queue grid and cards with grid-cols-1 and min-w-0', () => {
    render(<DashboardClient data={mockDashboardData} allLinks={[mockLink]} allTasks={[]} />);

    const recentHeading = screen.getByRole('heading', { name: 'Recent Links' });
    const recentCard = recentHeading.closest('.rounded-xl');
    const actionHeading = screen.getByRole('heading', { name: 'Action Queue' });
    const actionCard = actionHeading.closest('.rounded-xl');

    expect(recentCard?.className).toContain('min-w-0');
    expect(actionCard?.className).toContain('min-w-0');
    expect(recentCard?.parentElement?.className).toContain('grid-cols-1');
    expect(recentCard?.parentElement?.className).toContain('lg:grid-cols-2');

    const linkTitle = screen.getByRole('link', { name: longTitle });
    expect(linkTitle.className).toContain('truncate');
    expect(linkTitle.parentElement?.className).toContain('min-w-0');
    expect(linkTitle.parentElement?.className).toContain('flex-1');

    expect(screen.getByText('1 total')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /instagram\s*100%\s*1/i })).toHaveAttribute(
      'href',
      '/library?source=src-ig'
    );
  });
});
