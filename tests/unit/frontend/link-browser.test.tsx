import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { Collection, SavedLink } from '@/types';

const mockCollections: Collection[] = [
  {
    id: 'col-1',
    userId: 'u1',
    name: 'Ideas & Inspiration',
    description: null,
    icon: 'Lightbulb',
    color: '#F59E0B',
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    itemCount: 2,
    sourceCounts: { video: 1, post: 0, reading: 1 },
  },
];

const mockLinks: SavedLink[] = [
  {
    id: 'link-newer-unpinned',
    userId: 'u1',
    collectionId: 'col-1',
    collectionName: 'Ideas & Inspiration',
    collectionColor: '#F59E0B',
    collectionIcon: 'Lightbulb',
    sourceId: 'src-yt',
    sourceName: 'YouTube',
    sourceIcon: 'Play',
    sourceColor: '#EF4444',
    url: 'https://www.youtube.com/watch?v=newer',
    sourceType: 'video',
    platform: 'youtube',
    title: 'Newer Unpinned Video',
    description: null,
    thumbnailUrl: null,
    notes: null,
    isFavorite: false,
    isPinned: false,
    tags: [],
    tasks: [],
    createdAt: '2026-12-05T00:00:00.000Z',
    updatedAt: '2026-12-05T00:00:00.000Z',
  },
  {
    id: 'link-older-pinned',
    userId: 'u1',
    collectionId: 'col-1',
    collectionName: 'Ideas & Inspiration',
    collectionColor: '#F59E0B',
    collectionIcon: 'Lightbulb',
    sourceId: 'src-sub',
    sourceName: 'Substack',
    sourceIcon: 'Newspaper',
    sourceColor: '#F97316',
    url: 'https://stratechery.substack.com/p/pinned',
    sourceType: 'reading',
    platform: 'substack',
    title: 'Older Pinned Article',
    description: null,
    thumbnailUrl: null,
    notes: null,
    isFavorite: false,
    isPinned: true,
    tags: [],
    tasks: [],
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
  },
];

vi.mock('@/components/vault/vault-action-context', () => ({
  useVaultActions: () => ({
    collections: mockCollections,
    sources: [],
    openAddLink: vi.fn(),
    openQuickCapture: vi.fn(),
    openEditLink: vi.fn(),
    openEditNotes: vi.fn(),
    openCreateTask: vi.fn(),
    openCreateCollectionAndSelect: vi.fn(),
  }),
}));

vi.mock('@/hooks/api/use-vault', () => ({
  useLinksQuery: () => ({ data: { success: true, data: mockLinks } }),
  useCollectionsQuery: () => ({ data: { success: true, data: mockCollections } }),
  useLinkMutations: () => ({
    toggleFavoriteLink: vi.fn(),
    togglePinLink: vi.fn(),
    moveLinkCollection: vi.fn(),
    deleteLink: vi.fn(),
  }),
}));

import { LinkBrowser } from '@/components/links/link-browser';

describe('LinkBrowser collection pinning sort', () => {
  it('places pinned links first when scoped to a collection', () => {
    render(
      <LinkBrowser
        links={mockLinks}
        collections={mockCollections}
        tags={[]}
        fixedCollectionId="col-1"
      />
    );

    const pinnedHeading = screen.getByText('Older Pinned Article');
    const unpinnedHeading = screen.getByText('Newer Unpinned Video');
    expect(
      Boolean(
        pinnedHeading.compareDocumentPosition(unpinnedHeading) & Node.DOCUMENT_POSITION_FOLLOWING
      )
    ).toBe(true);
  });

  it('keeps chronological order outside collection scope', () => {
    render(<LinkBrowser links={mockLinks} collections={mockCollections} tags={[]} />);

    const pinnedHeading = screen.getByText('Older Pinned Article');
    const unpinnedHeading = screen.getByText('Newer Unpinned Video');
    expect(
      Boolean(
        unpinnedHeading.compareDocumentPosition(pinnedHeading) & Node.DOCUMENT_POSITION_FOLLOWING
      )
    ).toBe(true);
  });
});
