import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockGetCurrentUser = vi.fn();
const mockGetUserProjects = vi.fn();
const mockCreateProjectAction = vi.fn();
const mockUpdateProjectAction = vi.fn();
const mockUpdateProjectStatusAction = vi.fn();
const mockDeleteProjectAction = vi.fn();

vi.mock('@/lib/auth/session', () => ({
  getCurrentUser: () => mockGetCurrentUser(),
}));

vi.mock('@/lib/db/queries', () => ({
  getUserProjects: (userId: string) => mockGetUserProjects(userId),
}));

vi.mock('@/lib/actions/projects', () => ({
  createProjectAction: (input: unknown) => mockCreateProjectAction(input),
  updateProjectAction: (id: string, input: unknown) => mockUpdateProjectAction(id, input),
  updateProjectStatusAction: (id: string, status: unknown) =>
    mockUpdateProjectStatusAction(id, status),
  deleteProjectAction: (id: string) => mockDeleteProjectAction(id),
}));

import { GET, POST } from '@/app/api/projects/route';
import { DELETE, PATCH } from '@/app/api/projects/[id]/route';

describe('Projects API routes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects unauthenticated GET and POST requests with 401', async () => {
    mockGetCurrentUser.mockResolvedValue(null);

    const getRes = await GET();
    expect(getRes.status).toBe(401);

    const postReq = new Request('http://localhost:3000/api/projects', {
      method: 'POST',
      body: JSON.stringify({ name: 'Website' }),
    });
    const postRes = await POST(postReq);
    expect(postRes.status).toBe(401);
  });

  it('lists and creates projects when authenticated', async () => {
    mockGetCurrentUser.mockResolvedValue({ id: 'u1' });
    mockGetUserProjects.mockResolvedValue([{ id: 'p1', name: 'Miscellaneous', isDefault: true }]);

    const getRes = await GET();
    expect(getRes.status).toBe(200);
    expect(await getRes.json()).toEqual({
      success: true,
      data: [{ id: 'p1', name: 'Miscellaneous', isDefault: true }],
    });

    mockCreateProjectAction.mockResolvedValue({ success: true, data: { id: 'p2' } });
    const postReq = new Request('http://localhost:3000/api/projects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Launch', color: '#6366F1' }),
    });
    const postRes = await POST(postReq);
    expect(postRes.status).toBe(201);
    expect(await postRes.json()).toEqual({ success: true, data: { id: 'p2' } });
  });

  it('updates status and prevents deleting built-in Miscellaneous', async () => {
    mockGetCurrentUser.mockResolvedValue({ id: 'u1' });
    const ctx = {
      params: Promise.resolve({ id: 'proj-misc' }),
    } as RouteContext<'/api/projects/[id]'>;

    mockUpdateProjectStatusAction.mockResolvedValue({ success: true });
    const patchReq = new Request('http://localhost:3000/api/projects/proj-misc', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'status', status: 'completed' }),
    });
    const patchRes = await PATCH(patchReq, ctx);
    expect(patchRes.status).toBe(200);
    expect(mockUpdateProjectStatusAction).toHaveBeenCalledWith('proj-misc', 'completed');

    mockDeleteProjectAction.mockResolvedValue({
      success: false,
      error: 'The built-in Miscellaneous project cannot be deleted.',
    });
    const delReq = new Request('http://localhost:3000/api/projects/proj-misc', {
      method: 'DELETE',
    });
    const delRes = await DELETE(delReq, ctx);
    expect(delRes.status).toBe(400);
    expect(await delRes.json()).toEqual({
      success: false,
      error: 'The built-in Miscellaneous project cannot be deleted.',
    });
  });
});
