import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockGetCurrentUser = vi.fn();
const mockFindFirst = vi.fn();
const mockUpdateMany = vi.fn();
const mockFetchSafeThumbnailImage = vi.fn();
const mockFetchLinkMetadataPreview = vi.fn();

vi.mock('@/lib/auth/session', () => ({
  getCurrentUser: () => mockGetCurrentUser(),
}));

vi.mock('@/lib/db/prisma', () => ({
  getPrisma: () => ({
    savedLink: {
      findFirst: (...args: unknown[]) => mockFindFirst(...args),
      updateMany: (...args: unknown[]) => mockUpdateMany(...args),
    },
  }),
}));

vi.mock('@/lib/utils/link-metadata', () => ({
  fetchSafeThumbnailImage: (url: string) => mockFetchSafeThumbnailImage(url),
  fetchLinkMetadataPreview: (url: string) => mockFetchLinkMetadataPreview(url),
  createThumbnailImageResponse: (payload: { body: ArrayBuffer; contentType: string }) =>
    new Response(payload.body, {
      status: 200,
      headers: {
        'Content-Type': payload.contentType,
        'Cache-Control': 'private, max-age=3600, stale-while-revalidate=86400',
        'X-Content-Type-Options': 'nosniff',
      },
    }),
}));

import { GET as getLinkThumbnail } from '@/app/api/links/[id]/thumbnail/route';
import { GET as getPreviewThumbnail } from '@/app/api/links/thumbnail/route';

describe('Thumbnail proxy routes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUpdateMany.mockResolvedValue({ count: 1 });
  });

  it('returns 401 on GET /api/links/[id]/thumbnail when unauthenticated', async () => {
    mockGetCurrentUser.mockResolvedValue(null);
    const res = await getLinkThumbnail(new Request('http://localhost/api/links/l1/thumbnail'), {
      params: Promise.resolve({ id: 'l1' }),
    } as never);
    expect(res.status).toBe(401);
  });

  it('serves stored thumbnail bytes with nosniff header when fetch succeeds', async () => {
    mockGetCurrentUser.mockResolvedValue({ id: 'u1' });
    mockFindFirst.mockResolvedValue({
      id: 'l1',
      url: 'https://www.instagram.com/reel/abc/',
      thumbnailUrl: 'https://scontent.cdninstagram.com/old.jpg',
    });
    mockFetchSafeThumbnailImage.mockResolvedValue({
      body: new Uint8Array([1, 2, 3]).buffer,
      contentType: 'image/jpeg',
    });

    const res = await getLinkThumbnail(new Request('http://localhost/api/links/l1/thumbnail'), {
      params: Promise.resolve({ id: 'l1' }),
    } as never);

    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('image/jpeg');
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(mockFetchLinkMetadataPreview).not.toHaveBeenCalled();
  });

  it('refreshes expired thumbnails from link metadata and persists the updated URL', async () => {
    mockGetCurrentUser.mockResolvedValue({ id: 'u1' });
    mockFindFirst.mockResolvedValue({
      id: 'l1',
      url: 'https://www.instagram.com/reel/abc/',
      thumbnailUrl: 'https://scontent.cdninstagram.com/expired.jpg',
    });
    mockFetchSafeThumbnailImage.mockResolvedValueOnce(null).mockResolvedValueOnce({
      body: new Uint8Array([4, 5, 6]).buffer,
      contentType: 'image/webp',
    });
    mockFetchLinkMetadataPreview.mockResolvedValue({
      title: 'Reel',
      description: null,
      thumbnailUrl: 'https://scontent.cdninstagram.com/fresh.webp',
    });

    const res = await getLinkThumbnail(new Request('http://localhost/api/links/l1/thumbnail'), {
      params: Promise.resolve({ id: 'l1' }),
    } as never);

    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('image/webp');
    expect(mockFetchLinkMetadataPreview).toHaveBeenCalledWith(
      'https://www.instagram.com/reel/abc/'
    );
    expect(mockUpdateMany).toHaveBeenCalledWith({
      where: { id: 'l1', userId: 'u1' },
      data: { thumbnailUrl: 'https://scontent.cdninstagram.com/fresh.webp' },
    });
  });

  it('proxies safe preview image URLs on GET /api/links/thumbnail and rejects missing/unsafe ones', async () => {
    mockGetCurrentUser.mockResolvedValue({ id: 'u1' });

    const missingRes = await getPreviewThumbnail(
      new Request('http://localhost/api/links/thumbnail')
    );
    expect(missingRes.status).toBe(400);

    mockFetchSafeThumbnailImage.mockResolvedValueOnce(null);
    const unsafeRes = await getPreviewThumbnail(
      new Request('http://localhost/api/links/thumbnail?url=http%3A%2F%2F127.0.0.1%2Fx.png')
    );
    expect(unsafeRes.status).toBe(404);

    mockFetchSafeThumbnailImage.mockResolvedValueOnce({
      body: new Uint8Array([7, 8, 9]).buffer,
      contentType: 'image/png',
    });
    const okRes = await getPreviewThumbnail(
      new Request('http://localhost/api/links/thumbnail?url=https%3A%2F%2Fexample.com%2Fa.png')
    );
    expect(okRes.status).toBe(200);
    expect(okRes.headers.get('Content-Type')).toBe('image/png');
  });
});
