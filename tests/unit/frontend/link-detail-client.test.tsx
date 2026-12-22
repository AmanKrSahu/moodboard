import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { SavedLink } from '@/types';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

const openPlayVideoMock = vi.fn();

vi.mock('@/components/vault/vault-action-context', () => ({
  useVaultActions: () => ({
    openEditLink: vi.fn(),
    openPlayVideo: openPlayVideoMock,
    openCreateTask: vi.fn(),
    openEditTask: vi.fn(),
  }),
}));

vi.mock('@/hooks/api/use-vault', () => ({
  useLinkMutations: () => ({
    updateLinkNotes: vi.fn(),
    toggleFavoriteLink: vi.fn(),
    togglePinLink: vi.fn(),
    deleteLink: vi.fn(),
  }),
  useTaskMutations: () => ({
    updateTaskStatus: vi.fn(),
  }),
}));

import { LinkDetailClient } from '@/components/links/link-detail-client';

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
  title: 'Dylan Vaughn on Instagram: "S.I about to give us 11D"',
  description:
    '172K likes, 2,256 comments - dylan2045ad on December 6, 2026: "A short reel discussing higher dimensions.".',
  thumbnailUrl: 'https://images.example.com/thumb.jpg',
  notes: null,
  isFavorite: false,
  isPinned: false,
  tags: [],
  tasks: [],
  createdAt: '2026-12-08T00:00:00.000Z',
  updatedAt: '2026-12-08T00:00:00.000Z',
};

describe('LinkDetailClient UI refinements', () => {
  it('separates media and details into two components with parsed engagement stats and no raw URL', () => {
    render(<LinkDetailClient link={sampleLink} linkedTasks={[]} />);

    const addTaskButtons = screen.getAllByRole('button', { name: /add task/i });
    expect(addTaskButtons).toHaveLength(1);
    expect(screen.getByText('No tasks linked yet.')).toBeInTheDocument();
    expect(screen.queryByText(sampleLink.url)).not.toBeInTheDocument();

    const thumbImg = screen.getByRole('img', { name: sampleLink.title! });
    const mediaCard = thumbImg.parentElement?.parentElement;
    expect(thumbImg.className).toContain('absolute');
    expect(mediaCard?.className).toContain('aspect-[4/5]');
    expect(mediaCard?.className).toContain('sm:max-w-[260px]');

    const titleHeading = screen.getByRole('heading', { name: sampleLink.title! });
    expect(mediaCard?.contains(titleHeading)).toBe(false);
    expect(screen.getByText('172K')).toBeInTheDocument();
    expect(screen.getByText('2,256')).toBeInTheDocument();
    expect(screen.getByText('@dylan2045ad')).toBeInTheDocument();
    expect(screen.getByText('A short reel discussing higher dimensions.')).toBeInTheDocument();
    expect(screen.getByText('Posted December 6, 2026')).toBeInTheDocument();

    const playLink = screen.getByRole('link', { name: /play video on instagram/i });
    expect(playLink).toHaveAttribute('href', sampleLink.url);
    expect(playLink).toHaveAttribute('target', '_blank');
    expect(screen.getByRole('link', { name: /open on instagram/i })).toHaveAttribute(
      'href',
      sampleLink.url
    );
    expect(screen.getByRole('button', { name: /more link actions/i })).toBeInTheDocument();
  });

  it('omits duplicated caption text when it already matches the title', () => {
    const duplicateCaptionLink: SavedLink = {
      ...sampleLink,
      title: 'Dylan Vaughn on Instagram: "S.I about to give us 11D."',
      description:
        '172K likes, 2,256 comments - dylan2045ad on December 6, 2026: "S.I about to give us 11D.".',
    };
    render(<LinkDetailClient link={duplicateCaptionLink} linkedTasks={[]} />);

    expect(screen.getByText('@dylan2045ad')).toBeInTheDocument();
    expect(screen.queryByText('S.I about to give us 11D.')).not.toBeInTheDocument();
  });

  it('opens in-app video player from the hero thumbnail for playable video links', () => {
    openPlayVideoMock.mockClear();
    const ytLink: SavedLink = {
      ...sampleLink,
      url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      platform: 'youtube',
      sourceName: 'YouTube',
    };
    render(<LinkDetailClient link={ytLink} linkedTasks={[]} />);

    fireEvent.click(screen.getByRole('button', { name: /play video/i }));
    expect(openPlayVideoMock).toHaveBeenCalledWith(ytLink);
    expect(screen.getByRole('link', { name: /open on youtube/i })).toHaveAttribute(
      'href',
      ytLink.url
    );
  });

  it('renders all assigned collections as clickable links', () => {
    const multiColLink: SavedLink = {
      ...sampleLink,
      collections: [
        { id: 'col-1', name: 'Scientific Theory', color: '#F59E0B', icon: 'Lightbulb' },
        { id: 'col-2', name: 'Deep Dives', color: '#0EA5E9', icon: 'BookOpen' },
      ],
    };
    render(<LinkDetailClient link={multiColLink} linkedTasks={[]} />);

    expect(screen.getByRole('link', { name: 'Scientific Theory' })).toHaveAttribute(
      'href',
      '/collections/col-1'
    );
    expect(screen.getByRole('link', { name: 'Deep Dives' })).toHaveAttribute(
      'href',
      '/collections/col-2'
    );
  });
});
