import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { Collection, SavedLink, Source } from '@/types';
import { ApiError } from '@/hooks/api/use-api';

const mockCreateLink = vi.fn();
const mockUpdateLink = vi.fn();
const mockToastInfo = vi.fn();

vi.mock('@/hooks/api/use-vault', () => ({
  useLinkMutations: () => ({
    createLink: (...args: unknown[]) => mockCreateLink(...args),
    updateLink: (...args: unknown[]) => mockUpdateLink(...args),
  }),
}));

vi.mock('@/components/ui/toast', () => ({
  toast: {
    info: (...args: unknown[]) => mockToastInfo(...args),
    success: vi.fn(),
    error: vi.fn(),
  },
}));

import { LinkFormModal } from '@/components/links/link-form-modal';

const mockCollection: Collection = {
  id: '550e8400-e29b-41d4-a716-446655440001',
  userId: '550e8400-e29b-41d4-a716-446655440000',
  name: 'Ideas & Inspiration',
  description: null,
  icon: 'Lightbulb',
  color: '#F59E0B',
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
  itemCount: 1,
  sourceCounts: { video: 1, post: 0, reading: 0 },
};

const mockSource: Source = {
  id: '550e8400-e29b-41d4-a716-446655440003',
  userId: '550e8400-e29b-41d4-a716-446655440000',
  name: 'Instagram',
  sourceType: null,
  domains: 'instagram.com',
  icon: 'Camera',
  color: '#E1306C',
  linkCount: 1,
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
};

const existingLink: SavedLink = {
  id: '550e8400-e29b-41d4-a716-446655440002',
  userId: '550e8400-e29b-41d4-a716-446655440000',
  collectionId: mockCollection.id,
  collectionName: mockCollection.name,
  collectionColor: mockCollection.color,
  collectionIcon: mockCollection.icon,
  collections: [
    {
      id: mockCollection.id,
      name: mockCollection.name,
      color: mockCollection.color,
      icon: mockCollection.icon,
    },
  ],
  sourceId: null,
  sourceName: 'Instagram',
  sourceIcon: 'Camera',
  sourceColor: '#EC4899',
  url: 'https://www.instagram.com/reel/C8xYz123AbC/',
  sourceType: 'video',
  platform: 'instagram',
  title: 'Saved Reel',
  description: null,
  thumbnailUrl: null,
  notes: 'Existing note',
  isFavorite: true,
  isPinned: false,
  tags: [],
  tasks: [],
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
};

describe('LinkFormModal duplicate URL redirect to edit', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows inline edit prompt when typing an existing URL and switches on click', () => {
    const onOpenExistingLink = vi.fn();

    render(
      <LinkFormModal
        open
        onOpenChange={vi.fn()}
        collections={[mockCollection]}
        existingLinks={[existingLink]}
        onOpenExistingLink={onOpenExistingLink}
      />
    );

    const urlInput = screen.getByLabelText(/^url/i);
    fireEvent.change(urlInput, {
      target: {
        value: 'https://www.instagram.com/reel/C8xYz123AbC/?utm_source=ig_web_copy_link',
      },
    });

    expect(screen.getByText(/already saved in ideas & inspiration/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Edit link' }));

    expect(onOpenExistingLink).toHaveBeenCalledWith(existingLink);
    expect(mockToastInfo).toHaveBeenCalledWith('This URL is already saved — opened for editing.');
  });

  it('immediately redirects to edit when pasting an already saved URL', () => {
    const onOpenExistingLink = vi.fn();

    render(
      <LinkFormModal
        open
        onOpenChange={vi.fn()}
        collections={[mockCollection]}
        existingLinks={[existingLink]}
        onOpenExistingLink={onOpenExistingLink}
      />
    );

    const urlInput = screen.getByLabelText(/^url/i);
    fireEvent.paste(urlInput, {
      clipboardData: {
        getData: () => 'https://www.instagram.com/reel/C8xYz123AbC/?igsh=xyz',
      },
    });

    expect(onOpenExistingLink).toHaveBeenCalledWith(existingLink);
    expect(mockToastInfo).toHaveBeenCalledTimes(1);
  });

  it('redirects to edit on submit without calling createLink when duplicate is cached', () => {
    const onOpenExistingLink = vi.fn();

    render(
      <LinkFormModal
        open
        onOpenChange={vi.fn()}
        collections={[mockCollection]}
        existingLinks={[existingLink]}
        onOpenExistingLink={onOpenExistingLink}
      />
    );

    const urlInput = screen.getByLabelText(/^url/i);
    fireEvent.change(urlInput, { target: { value: existingLink.url } });
    fireEvent.click(screen.getByRole('button', { name: /save link/i }));

    expect(mockCreateLink).not.toHaveBeenCalled();
    expect(onOpenExistingLink).toHaveBeenCalledWith(existingLink);
  });

  it('fetches and opens existing link when server returns 409 DUPLICATE_URL', async () => {
    const onOpenExistingLink = vi.fn();
    mockCreateLink.mockRejectedValue(
      new ApiError('This URL is already saved in your library.', {
        status: 409,
        code: 'DUPLICATE_URL',
        existingLinkId: existingLink.id,
      })
    );
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({ success: true, data: existingLink }),
    } as Response);

    try {
      render(
        <LinkFormModal
          open
          onOpenChange={vi.fn()}
          collections={[mockCollection]}
          sources={[mockSource]}
          existingLinks={[]}
          onOpenExistingLink={onOpenExistingLink}
        />
      );

      const urlInput = screen.getByLabelText(/^url/i);
      fireEvent.change(urlInput, { target: { value: existingLink.url } });
      fireEvent.click(screen.getByRole('button', { name: /save link/i }));

      await waitFor(() => {
        expect(onOpenExistingLink).toHaveBeenCalledWith(existingLink);
      });
      expect(fetchSpy).toHaveBeenCalledWith(`/api/links/${encodeURIComponent(existingLink.id)}`);
    } finally {
      fetchSpy.mockRestore();
    }
  });
});
