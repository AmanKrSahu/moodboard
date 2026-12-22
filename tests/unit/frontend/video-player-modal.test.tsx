import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { SavedLink } from '@/types';
import { VideoPlayerModal } from '@/components/links/video-player-modal';

const baseLink: SavedLink = {
  id: 'link-1',
  userId: 'u1',
  collectionId: 'col-1',
  collectionName: 'Scientific Theory',
  collectionColor: '#F59E0B',
  collectionIcon: 'Lightbulb',
  collections: [{ id: 'col-1', name: 'Scientific Theory', color: '#F59E0B', icon: 'Lightbulb' }],
  sourceId: 'src-yt',
  sourceName: 'YouTube',
  sourceIcon: 'Play',
  sourceColor: '#EF4444',
  url: 'https://www.youtube.com/shorts/abc123XYZ',
  sourceType: 'video',
  platform: 'youtube',
  title: '11D Short Explained',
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

describe('VideoPlayerModal', () => {
  it('renders a full-bleed dark mobile theater iframe with a single Open redirect button for YouTube Shorts', () => {
    render(<VideoPlayerModal open onOpenChange={vi.fn()} link={baseLink} />);

    const dialog = screen.getByRole('dialog');
    expect(dialog.className).toContain('h-dvh');
    expect(dialog.className).toContain('bg-black');

    const iframe = screen.getByTitle('11D Short Explained') as HTMLIFrameElement;
    expect(iframe.tagName).toBe('IFRAME');
    expect(iframe.src).toBe(
      'https://www.youtube-nocookie.com/embed/abc123XYZ?autoplay=1&rel=0&playsinline=1'
    );

    const redirectLinks = screen.getAllByRole('link', { name: /open/i });
    expect(redirectLinks).toHaveLength(1);
    expect(redirectLinks[0]).toHaveAttribute('href', baseLink.url);
    expect(redirectLinks[0]).toHaveAttribute('target', '_blank');
  });

  it('renders custom HTML5 video controls (mute, -10s, +10s, play/pause, scrubber) for direct MP4 URLs', () => {
    const mp4Link: SavedLink = {
      ...baseLink,
      url: 'https://cdn.example.com/clips/sample.mp4',
      platform: 'web',
      sourceName: 'Direct Video',
      title: 'Sample MP4',
    };

    render(<VideoPlayerModal open onOpenChange={vi.fn()} link={mp4Link} />);

    expect(screen.getByLabelText('Sample MP4', { selector: 'video' }).tagName).toBe('VIDEO');
    expect(screen.getByRole('button', { name: /mute video/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /rewind 10 seconds/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /forward 10 seconds/i })).toBeInTheDocument();
    expect(screen.getByRole('slider', { name: /seek video position/i })).toBeInTheDocument();

    const muteBtn = screen.getByRole('button', { name: /mute video/i });
    fireEvent.click(muteBtn);
    expect(screen.getByRole('button', { name: /unmute video/i })).toBeInTheDocument();
  });
});
