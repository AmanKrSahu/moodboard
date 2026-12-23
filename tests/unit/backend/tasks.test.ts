import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockRequireActionUser = vi.fn();
const mockProjectFindMany = vi.fn();
const mockSavedLinkFindMany = vi.fn();
const mockTaskCreate = vi.fn();
const mockTaskFindFirst = vi.fn();
const mockTaskUpdate = vi.fn();
const mockTaskProjectDeleteMany = vi.fn();
const mockTaskProjectCreateMany = vi.fn();
const mockTaskLinkDeleteMany = vi.fn();
const mockTaskLinkCreateMany = vi.fn();
const mockTransaction = vi.fn();
const mockRevalidatePath = vi.fn();

const mockPrisma = {
  project: {
    findMany: (...args: unknown[]) => mockProjectFindMany(...args),
  },
  savedLink: {
    findMany: (...args: unknown[]) => mockSavedLinkFindMany(...args),
  },
  task: {
    create: (...args: unknown[]) => mockTaskCreate(...args),
    findFirst: (...args: unknown[]) => mockTaskFindFirst(...args),
    update: (...args: unknown[]) => mockTaskUpdate(...args),
  },
  taskProject: {
    deleteMany: (...args: unknown[]) => mockTaskProjectDeleteMany(...args),
    createMany: (...args: unknown[]) => mockTaskProjectCreateMany(...args),
  },
  taskLink: {
    deleteMany: (...args: unknown[]) => mockTaskLinkDeleteMany(...args),
    createMany: (...args: unknown[]) => mockTaskLinkCreateMany(...args),
  },
  $transaction: (ops: unknown) => mockTransaction(ops),
};

vi.mock('next/cache', () => ({
  revalidatePath: (...args: unknown[]) => mockRevalidatePath(...args),
}));

vi.mock('@/lib/auth/session', () => ({
  requireActionUser: () => mockRequireActionUser(),
}));

vi.mock('@/lib/db/prisma', () => ({
  getPrisma: () => mockPrisma,
  isUuid: (val: string) =>
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val),
}));

import { createTaskAction, updateTaskAction } from '@/lib/actions/tasks';
import { TEST_IDS } from '../../fixtures/vault.fixture';

const PROJECT_ID = '55555555-5555-4555-8555-555555555555';
const SECOND_PROJECT_ID = '55555555-5555-4555-8555-555555555556';
const TASK_ID = '66666666-6666-4666-8666-666666666666';
const SECOND_LINK_ID = '77777777-7777-4777-8777-777777777777';
const THIRD_LINK_ID = '88888888-8888-4888-8888-888888888888';

describe('Task actions multi-link and multi-project support', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireActionUser.mockResolvedValue({ id: TEST_IDS.userId });
    mockProjectFindMany.mockResolvedValue([{ id: PROJECT_ID }]);
    mockTransaction.mockImplementation(async (ops: Promise<unknown>[]) => Promise.all(ops));
  });

  it('creates a task linked to multiple saved links atomically and revalidates each link page', async () => {
    mockSavedLinkFindMany.mockResolvedValue([{ id: TEST_IDS.linkId }, { id: SECOND_LINK_ID }]);
    mockTaskCreate.mockResolvedValue({ id: TASK_ID });

    const res = await createTaskAction({
      title: 'Synthesize references',
      projectId: PROJECT_ID,
      linkIds: [TEST_IDS.linkId, SECOND_LINK_ID, TEST_IDS.linkId],
      status: 'todo',
      priority: 'high',
    });

    expect(res).toEqual({ success: true, data: { id: TASK_ID } });
    expect(mockSavedLinkFindMany).toHaveBeenCalledWith({
      where: { id: { in: [TEST_IDS.linkId, SECOND_LINK_ID] }, userId: TEST_IDS.userId },
      select: { id: true },
    });
    expect(mockTaskCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          linkId: TEST_IDS.linkId,
          taskLinks: {
            create: [{ linkId: TEST_IDS.linkId }, { linkId: SECOND_LINK_ID }],
          },
        }),
      })
    );
    expect(mockRevalidatePath).toHaveBeenCalledWith(`/library/${TEST_IDS.linkId}`);
    expect(mockRevalidatePath).toHaveBeenCalledWith(`/library/${SECOND_LINK_ID}`);
  });

  it('rejects creating a task when any selected link is missing', async () => {
    mockSavedLinkFindMany.mockResolvedValue([{ id: TEST_IDS.linkId }]);

    const res = await createTaskAction({
      title: 'Missing link check',
      projectId: PROJECT_ID,
      linkIds: [TEST_IDS.linkId, SECOND_LINK_ID],
      status: 'todo',
      priority: 'medium',
    });

    expect(res.success).toBe(false);
    expect(res.error).toMatch(/one or more selected source links/i);
    expect(mockTaskCreate).not.toHaveBeenCalled();
  });

  it('updates task links via batched transaction and revalidates old and new link pages', async () => {
    mockTaskFindFirst.mockResolvedValue({
      id: TASK_ID,
      linkId: TEST_IDS.linkId,
      completedAt: null,
      taskLinks: [{ linkId: TEST_IDS.linkId }],
    });
    mockSavedLinkFindMany.mockResolvedValue([{ id: SECOND_LINK_ID }, { id: THIRD_LINK_ID }]);
    mockTaskUpdate.mockResolvedValue({ id: TASK_ID });
    mockTaskLinkDeleteMany.mockResolvedValue({ count: 1 });
    mockTaskLinkCreateMany.mockResolvedValue({ count: 2 });

    const res = await updateTaskAction({
      id: TASK_ID,
      linkIds: [SECOND_LINK_ID, THIRD_LINK_ID],
    });

    expect(res).toEqual({ success: true });
    expect(mockTransaction).toHaveBeenCalledTimes(1);
    expect(mockTaskUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: TASK_ID },
        data: expect.objectContaining({ linkId: SECOND_LINK_ID }),
      })
    );
    expect(mockTaskLinkDeleteMany).toHaveBeenCalledWith({
      where: { taskId: TASK_ID, linkId: { notIn: [SECOND_LINK_ID, THIRD_LINK_ID] } },
    });
    expect(mockTaskLinkCreateMany).toHaveBeenCalledWith({
      data: [
        { taskId: TASK_ID, linkId: SECOND_LINK_ID },
        { taskId: TASK_ID, linkId: THIRD_LINK_ID },
      ],
      skipDuplicates: true,
    });
    expect(mockRevalidatePath).toHaveBeenCalledWith(`/library/${TEST_IDS.linkId}`);
    expect(mockRevalidatePath).toHaveBeenCalledWith(`/library/${SECOND_LINK_ID}`);
    expect(mockRevalidatePath).toHaveBeenCalledWith(`/library/${THIRD_LINK_ID}`);
  });

  it('clears all links when linkIds is empty', async () => {
    mockTaskFindFirst.mockResolvedValue({
      id: TASK_ID,
      linkId: TEST_IDS.linkId,
      completedAt: null,
      taskLinks: [{ linkId: TEST_IDS.linkId }],
    });
    mockTaskUpdate.mockResolvedValue({ id: TASK_ID });
    mockTaskLinkDeleteMany.mockResolvedValue({ count: 1 });

    const res = await updateTaskAction({
      id: TASK_ID,
      linkIds: [],
    });

    expect(res).toEqual({ success: true });
    expect(mockTaskUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ linkId: null }),
      })
    );
    expect(mockTaskLinkDeleteMany).toHaveBeenCalledWith({
      where: { taskId: TASK_ID },
    });
    expect(mockTaskLinkCreateMany).not.toHaveBeenCalled();
  });

  it('creates and updates a task assigned to multiple projects', async () => {
    mockProjectFindMany.mockResolvedValue([{ id: PROJECT_ID }, { id: SECOND_PROJECT_ID }]);
    mockTaskCreate.mockResolvedValue({ id: TASK_ID });

    const createRes = await createTaskAction({
      title: 'Shared task',
      projectIds: [PROJECT_ID, SECOND_PROJECT_ID, PROJECT_ID],
      status: 'todo',
      priority: 'medium',
    });

    expect(createRes).toEqual({ success: true, data: { id: TASK_ID } });
    expect(mockTaskCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          projectId: PROJECT_ID,
          taskProjects: {
            create: [{ projectId: PROJECT_ID }, { projectId: SECOND_PROJECT_ID }],
          },
        }),
      })
    );

    mockTaskFindFirst.mockResolvedValue({
      id: TASK_ID,
      linkId: null,
      completedAt: null,
      taskLinks: [],
    });
    mockTaskUpdate.mockResolvedValue({ id: TASK_ID });
    mockTaskProjectDeleteMany.mockResolvedValue({ count: 0 });
    mockTaskProjectCreateMany.mockResolvedValue({ count: 2 });

    const updateRes = await updateTaskAction({
      id: TASK_ID,
      projectIds: [SECOND_PROJECT_ID, PROJECT_ID],
    });

    expect(updateRes).toEqual({ success: true });
    expect(mockTaskProjectDeleteMany).toHaveBeenCalledWith({
      where: { taskId: TASK_ID, projectId: { notIn: [SECOND_PROJECT_ID, PROJECT_ID] } },
    });
    expect(mockTaskProjectCreateMany).toHaveBeenCalledWith({
      data: [
        { taskId: TASK_ID, projectId: SECOND_PROJECT_ID },
        { taskId: TASK_ID, projectId: PROJECT_ID },
      ],
      skipDuplicates: true,
    });
  });
});
