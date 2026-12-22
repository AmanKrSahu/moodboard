import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { SavedLink } from '@/types';

const openPlayVideoMock = vi.fn();

vi.mock('@/components/vault/vault-action-context', () => ({
  useVaultActions: () => ({
    collections: [],
    openEditLink: vi.fn(),
    openEditNotes: vi.fn(),
    openPlayVideo: openPlayVideoMock,
    openCreateTask: vi.fn(),
    openCreateCollectionAndSelect: vi.fn(),
  }),
}));

vi.mock('@/hooks/api/use-vault', () => ({
  useLinkMutations: () => ({
    toggleFavoriteLink: vi.fn(),
    togglePinLink: vi.fn(),
    setLinkCollections: vi.fn(),
    moveLinkCollection: vi.fn(),
    deleteLink: vi.fn(),
  }),
}));

import { LinkCard } from '@/components/links/link-card';

const sampleLink: SavedLink = {
  id: 'link-1',
  userId: 'u1',
  collectionId: 'col-1',
  collectionName: 'Scientific Theory',
  collectionColor: '#F59E0B',
  collectionIcon: 'Lightbulb',
  collections: [{ id: 'col-1', name: 'Scientific Theory', color: '#F59E0B', icon: 'Lightbulb' }],
  sourceId: 'src-ig',
  sourceName: 'Instagram',
  sourceIcon: 'Camera',
  sourceColor: '#EC4899',
  url: 'https://www.instagram.com/reel/Dgoj0a-BQpx/',
  sourceType: 'video',
  platform: 'instagram',
  title: 'Sample Reel',
  description: null,
  thumbnailUrl: null,
  notes: null,
  isFavorite: false,
  isPinned: false,
  tags: [],
  tasks: [],
  createdAt: '2026-12-08T00:00:00.000Z',
  updatedAt: '2026-12-08T00:00:00.000Z',
};

describe('LinkCard vertical minimal grid layout', () => {
  it('uses a 4:5 vertical card without Notes/Task buttons, description, or external footer redirect', () => {
    render(<LinkCard link={sampleLink} collections={[]} viewMode="grid" />);

    expect(
      screen.queryByRole('link', { name: /open sample reel on instagram/i })
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^notes$/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^task$/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/no personal notes yet/i)).not.toBeInTheDocument();

    const article = screen.getByRole('article');
    expect(article.firstElementChild?.className).toMatch(/aspect-(?:4\/5|\[4\/5\])/);
  });

  it('triggers in-app video playback from the thumbnail play button for playable videos', () => {
    openPlayVideoMock.mockClear();
    const youtubeLink: SavedLink = {
      ...sampleLink,
      url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      platform: 'youtube',
      sourceName: 'YouTube',
    };
    render(<LinkCard link={youtubeLink} collections={[]} viewMode="grid" />);

    fireEvent.click(screen.getByRole('button', { name: /play video for sample reel/i }));
    expect(openPlayVideoMock).toHaveBeenCalledWith(youtubeLink);
  });

  it('renders a one-tap Play link opening Instagram natively without Notes/Task clutter', () => {
    render(<LinkCard link={sampleLink} collections={[]} viewMode="grid" />);

    const playLink = screen.getByRole('link', { name: /play video on instagram for sample reel/i });
    expect(playLink).toHaveAttribute('href', sampleLink.url);
    expect(playLink).toHaveAttribute('target', '_blank');
    expect(screen.getByText('Scientific Theory')).toBeInTheDocument();
  });

  it('uses a clean horizontal row without raw URL or cluttered toolbar buttons in list view', () => {
    render(
      <LinkCard
        link={{
          ...sampleLink,
          notes: 'Some personal markdown notes that should stay hidden in list view',
          isPinned: true,
        }}
        collections={[]}
        viewMode="list"
      />
    );

    const article = screen.getByRole('article');
    expect(article.className).toContain('flex items-center');
    expect(screen.queryByText(sampleLink.url)).not.toBeInTheDocument();
    expect(screen.queryByText(/some personal markdown notes/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /edit notes/i })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /create task from link/i })
    ).not.toBeInTheDocument();

    expect(screen.getByText('Sample Reel')).toBeInTheDocument();
    expect(screen.getByText('Instagram')).toBeInTheDocument();
    expect(screen.getByText('Scientific Theory')).toBeInTheDocument();
    expect(screen.getByText('Pinned')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /add to favorites/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /actions for sample reel/i })).toBeInTheDocument();
  });

  it('displays a +N indicator when a link belongs to multiple collections', () => {
    const multiColLink: SavedLink = {
      ...sampleLink,
      collections: [
        { id: 'col-1', name: 'Scientific Theory', color: '#F59E0B', icon: 'Lightbulb' },
        { id: 'col-2', name: 'Watch Later', color: '#EC4899', icon: 'Bookmark' },
        { id: 'col-3', name: 'Tech & Tools', color: '#6366F1', icon: 'Cpu' },
      ],
    };

    render(<LinkCard link={multiColLink} collections={[]} viewMode="grid" />);
    expect(screen.getByText('Scientific Theory')).toBeInTheDocument();
    expect(screen.getByText('+2')).toBeInTheDocument();
  });
});
