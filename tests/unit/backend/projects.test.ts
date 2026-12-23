import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockRequireActionUser = vi.fn();
const mockProjectFindFirst = vi.fn();
const mockProjectCreate = vi.fn();
const mockProjectUpdate = vi.fn();
const mockProjectDelete = vi.fn();
const mockTaskCount = vi.fn();
const mockTaskUpdateMany = vi.fn();
const mockTaskCreate = vi.fn();
const mockSavedLinkFindFirst = vi.fn();
const mockRevalidatePath = vi.fn();

const mockTx = {
  project: {
    findFirst: (...args: unknown[]) => mockProjectFindFirst(...args),
    create: (...args: unknown[]) => mockProjectCreate(...args),
    update: (...args: unknown[]) => mockProjectUpdate(...args),
    delete: (...args: unknown[]) => mockProjectDelete(...args),
  },
  task: {
    count: (...args: unknown[]) => mockTaskCount(...args),
    updateMany: (...args: unknown[]) => mockTaskUpdateMany(...args),
    create: (...args: unknown[]) => mockTaskCreate(...args),
  },
  savedLink: {
    findFirst: (...args: unknown[]) => mockSavedLinkFindFirst(...args),
  },
};

const mockPrisma = {
  ...mockTx,
  $transaction: async (cb: (tx: typeof mockTx) => Promise<unknown>) => cb(mockTx),
};

vi.mock('next/cache', () => ({
  revalidatePath: (...args: unknown[]) => mockRevalidatePath(...args),
}));

vi.mock('@/lib/auth/session', () => ({
  requireActionUser: () => mockRequireActionUser(),
}));

vi.mock('@/lib/db/prisma', () => ({
  getPrisma: () => mockPrisma,
  getPrismaErrorCode: () => undefined,
}));

import { deleteProjectAction, createProjectAction } from '@/lib/actions/projects';
import { createTaskAction } from '@/lib/actions/tasks';
import { TEST_IDS } from '../../fixtures/vault.fixture';

describe('Projects and default Miscellaneous assignment', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireActionUser.mockResolvedValue({ id: TEST_IDS.userId });
  });

  it('prevents deleting the built-in Miscellaneous project', async () => {
    mockProjectFindFirst.mockResolvedValue({
      id: 'proj-misc',
      name: 'Miscellaneous',
      isDefault: true,
    });

    const res = await deleteProjectAction('proj-misc');
    expect(res.success).toBe(false);
    expect(res.error).toMatch(/cannot be deleted/i);
    expect(mockProjectDelete).not.toHaveBeenCalled();
  });

  it('moves tasks to Miscellaneous before deleting a custom project', async () => {
    mockProjectFindFirst
      .mockResolvedValueOnce({
        id: 'proj-custom',
        name: 'Launch',
        isDefault: false,
      })
      .mockResolvedValueOnce({
        id: 'proj-misc',
        name: 'Miscellaneous',
        isDefault: true,
      });
    mockTaskCount.mockResolvedValue(2);
    mockTaskUpdateMany.mockResolvedValue({ count: 2 });
    mockProjectDelete.mockResolvedValue({ id: 'proj-custom' });

    const res = await deleteProjectAction('proj-custom');
    expect(res).toEqual({ success: true, data: { movedCount: 2 } });
    expect(mockTaskUpdateMany).toHaveBeenCalledWith({
      where: { projectId: 'proj-custom', userId: TEST_IDS.userId },
      data: { projectId: 'proj-misc' },
    });
    expect(mockProjectDelete).toHaveBeenCalledWith({ where: { id: 'proj-custom' } });
  });

  it('creates a custom project when name is unique and startDate is provided', async () => {
    mockProjectFindFirst.mockResolvedValue(null);
    mockProjectCreate.mockResolvedValue({ id: 'proj-new' });

    const res = await createProjectAction({
      name: 'AI Research',
      description: 'Weekly experiments',
      icon: 'Cpu',
      color: '#6366F1',
      status: 'active',
      startDate: '2026-12-01T12:00:00.000Z',
    });

    expect(res).toEqual({ success: true, data: { id: 'proj-new' } });
    expect(mockProjectCreate).toHaveBeenCalled();
  });

  it('requires startDate when creating a non-default project', async () => {
    mockProjectFindFirst.mockResolvedValue(null);

    const res = await createProjectAction({
      name: 'No Start Date',
      color: '#6366F1',
      status: 'active',
    });

    expect(res.success).toBe(false);
    expect(res.error).toMatch(/start date is required/i);
    expect(mockProjectCreate).not.toHaveBeenCalled();
  });

  it('assigns unassigned tasks to the Miscellaneous project by default', async () => {
    mockProjectFindFirst.mockResolvedValue(null);
    mockProjectCreate.mockResolvedValue({
      id: 'proj-misc-created',
      name: 'Miscellaneous',
      isDefault: true,
    });
    mockTaskCreate.mockResolvedValue({ id: 'task-1' });

    const res = await createTaskAction({
      title: 'Draft roadmap',
      status: 'todo',
      priority: 'medium',
      projectId: null,
    });

    expect(res).toEqual({ success: true, data: { id: 'task-1' } });
    expect(mockTaskCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: TEST_IDS.userId,
          projectId: 'proj-misc-created',
          title: 'Draft roadmap',
        }),
      })
    );
  });
});
