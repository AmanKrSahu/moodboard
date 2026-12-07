import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockGetCurrentUser = vi.fn();
const mockGetUserSources = vi.fn();
const mockCreateSourceAction = vi.fn();
const mockUpdateSourceAction = vi.fn();
const mockDeleteSourceAction = vi.fn();

vi.mock('@/lib/auth/session', () => ({
  getCurrentUser: () => mockGetCurrentUser(),
}));

vi.mock('@/lib/db/queries', () => ({
  getUserSources: (userId: string) => mockGetUserSources(userId),
}));

vi.mock('@/lib/actions/sources', () => ({
  createSourceAction: (input: unknown) => mockCreateSourceAction(input),
  updateSourceAction: (id: string, input: unknown) => mockUpdateSourceAction(id, input),
  deleteSourceAction: (id: string) => mockDeleteSourceAction(id),
}));

import { GET, POST } from '@/app/api/sources/route';
import { DELETE, PATCH } from '@/app/api/sources/[id]/route';

describe('Sources API routes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects unauthenticated GET and POST requests with 401', async () => {
    mockGetCurrentUser.mockResolvedValue(null);

    const getRes = await GET();
    expect(getRes.status).toBe(401);

    const postReq = new Request('http://localhost:3000/api/sources', {
      method: 'POST',
      body: JSON.stringify({ name: 'YouTube' }),
    });
    const postRes = await POST(postReq);
    expect(postRes.status).toBe(401);
  });

  it('lists and creates sources when authenticated', async () => {
    mockGetCurrentUser.mockResolvedValue({ id: 'u1' });
    mockGetUserSources.mockResolvedValue([{ id: 's1', name: 'YouTube', linkCount: 2 }]);

    const getRes = await GET();
    expect(getRes.status).toBe(200);
    expect(await getRes.json()).toEqual({
      success: true,
      data: [{ id: 's1', name: 'YouTube', linkCount: 2 }],
    });

    mockCreateSourceAction.mockResolvedValue({ success: true, data: { id: 's2' } });
    const postReq = new Request('http://localhost:3000/api/sources', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Substack', domains: 'substack.com', color: '#F97316' }),
    });
    const postRes = await POST(postReq);
    expect(postRes.status).toBe(201);
    expect(await postRes.json()).toEqual({ success: true, data: { id: 's2' } });
  });

  it('updates and deletes a source by ID', async () => {
    mockGetCurrentUser.mockResolvedValue({ id: 'u1' });
    const ctx = { params: Promise.resolve({ id: 'src-123' }) } as RouteContext<'/api/sources/[id]'>;

    mockUpdateSourceAction.mockResolvedValue({ success: true });
    const patchReq = new Request('http://localhost:3000/api/sources/src-123', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'YouTube', domains: 'youtube.com', color: '#EF4444' }),
    });
    const patchRes = await PATCH(patchReq, ctx);
    expect(patchRes.status).toBe(200);
    expect(mockUpdateSourceAction).toHaveBeenCalledWith('src-123', {
      name: 'YouTube',
      domains: 'youtube.com',
      color: '#EF4444',
    });

    mockDeleteSourceAction.mockResolvedValue({ success: true, data: { unlinkedCount: 3 } });
    const delReq = new Request('http://localhost:3000/api/sources/src-123', { method: 'DELETE' });
    const delRes = await DELETE(delReq, ctx);
    expect(delRes.status).toBe(200);
    expect(await delRes.json()).toEqual({ success: true, data: { unlinkedCount: 3 } });
  });
});
