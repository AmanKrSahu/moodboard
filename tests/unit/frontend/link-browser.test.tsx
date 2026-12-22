import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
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
    collections: [
      { id: 'col-1', name: 'Ideas & Inspiration', color: '#F59E0B', icon: 'Lightbulb' },
    ],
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
    collections: [
      { id: 'col-1', name: 'Ideas & Inspiration', color: '#F59E0B', icon: 'Lightbulb' },
    ],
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
    sources: [
      {
        id: 'src-yt',
        userId: 'u1',
        name: 'YouTube',
        sourceType: null,
        domains: 'youtube.com',
        icon: 'Play',
        color: '#EF4444',
        linkCount: 1,
        createdAt: '2026-12-01T00:00:00.000Z',
        updatedAt: '2026-12-01T00:00:00.000Z',
      },
      {
        id: 'src-sub',
        userId: 'u1',
        name: 'Substack',
        sourceType: null,
        domains: 'substack.com',
        icon: 'Newspaper',
        color: '#F97316',
        linkCount: 1,
        createdAt: '2026-12-01T00:00:00.000Z',
        updatedAt: '2026-12-01T00:00:00.000Z',
      },
    ],
    openAddLink: vi.fn(),
    openQuickCapture: vi.fn(),
    openEditLink: vi.fn(),
    openEditNotes: vi.fn(),
    openCreateTask: vi.fn(),
    openCreateCollectionAndSelect: vi.fn(),
  }),
}));

vi.mock('@/hooks/api/use-vault', () => ({
  useLinksQuery: (initialLinks: SavedLink[]) => ({ data: { success: true, data: initialLinks } }),
  useCollectionsQuery: (initialCollections: Collection[]) => ({
    data: { success: true, data: initialCollections },
  }),
  useLinkMutations: () => ({
    toggleFavoriteLink: vi.fn(),
    togglePinLink: vi.fn(),
    setLinkCollections: vi.fn(),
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

  it('preselects the source filter when initialSourceId is provided', () => {
    render(
      <LinkBrowser
        links={mockLinks}
        collections={mockCollections}
        tags={[]}
        initialSourceId="src-yt"
      />
    );

    expect(screen.getByText('Newer Unpinned Video')).toBeInTheDocument();
    expect(screen.queryByText('Older Pinned Article')).not.toBeInTheDocument();
    expect(screen.getByText(/showing 1 of 2 links/i)).toBeInTheDocument();
  });

  it('supports multi-select filtering across categories and sources', () => {
    render(
      <LinkBrowser
        links={mockLinks}
        collections={mockCollections}
        tags={[]}
        initialSourceIds={['src-yt', 'src-sub']}
      />
    );

    expect(screen.getByText(/showing 2 of 2 links/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^filters/i }));
    const categoryTrigger = screen.getByRole('combobox', { name: 'All categories' });
    fireEvent.click(categoryTrigger);
    fireEvent.click(screen.getByRole('option', { name: 'Reels & Video' }));

    expect(screen.getByText('Newer Unpinned Video')).toBeInTheDocument();
    expect(screen.queryByText('Older Pinned Article')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('option', { name: 'Reading Material' }));
    expect(screen.getByText('Older Pinned Article')).toBeInTheDocument();
    expect(categoryTrigger).toHaveTextContent('2 selected');
  });

  it('matches links belonging to multiple collections when filtering by secondary collection', () => {
    const multiColLink: SavedLink = {
      ...mockLinks[0],
      collections: [
        { id: 'col-1', name: 'Ideas & Inspiration', color: '#F59E0B', icon: 'Lightbulb' },
        { id: 'col-2', name: 'Tech & Tools', color: '#6366F1', icon: 'Cpu' },
      ],
    };
    const twoCollections: Collection[] = [
      ...mockCollections,
      {
        id: 'col-2',
        userId: 'u1',
        name: 'Tech & Tools',
        description: null,
        icon: 'Cpu',
        color: '#6366F1',
        createdAt: '2026-12-01T00:00:00.000Z',
        updatedAt: '2026-12-01T00:00:00.000Z',
        itemCount: 1,
        sourceCounts: { video: 1, post: 0, reading: 0 },
      },
    ];

    render(
      <LinkBrowser
        links={[multiColLink]}
        collections={twoCollections}
        tags={[]}
        fixedCollectionId="col-2"
      />
    );

    expect(screen.getByText('Newer Unpinned Video')).toBeInTheDocument();
  });
});
