import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockGetCurrentUser = vi.fn();
const mockFetchLinkMetadataPreview = vi.fn();

vi.mock('@/lib/auth/session', () => ({
  getCurrentUser: () => mockGetCurrentUser(),
}));

vi.mock('@/lib/utils/link-metadata', () => ({
  fetchLinkMetadataPreview: (url: string) => mockFetchLinkMetadataPreview(url),
}));

import { POST } from '@/app/api/links/metadata/route';

describe('POST /api/links/metadata', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns 401 when user is not authenticated', async () => {
    mockGetCurrentUser.mockResolvedValue(null);

    const req = new Request('http://localhost:3000/api/links/metadata', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: 'https://example.com/post' }),
    });

    const res = await POST(req);
    expect(res.status).toBe(401);
  });

  it('returns 400 for invalid or private URLs', async () => {
    mockGetCurrentUser.mockResolvedValue({ id: 'u1', email: 'user@example.com' });

    const req = new Request('http://localhost:3000/api/links/metadata', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: 'http://localhost:3000/private' }),
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
    expect(mockFetchLinkMetadataPreview).not.toHaveBeenCalled();
  });

  it('returns 200 with metadata preview when authenticated and valid', async () => {
    mockGetCurrentUser.mockResolvedValue({ id: 'u1', email: 'user@example.com' });
    mockFetchLinkMetadataPreview.mockResolvedValue({
      title: 'Example Article',
      description: 'Summary',
      thumbnailUrl: 'https://example.com/thumb.png',
    });

    const req = new Request('http://localhost:3000/api/links/metadata', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: 'https://example.com/article?utm_source=x' }),
    });

    const res = await POST(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json).toEqual({
      success: true,
      data: {
        title: 'Example Article',
        description: 'Summary',
        thumbnailUrl: 'https://example.com/thumb.png',
      },
    });
    expect(mockFetchLinkMetadataPreview).toHaveBeenCalledWith('https://example.com/article');
  });
});
