import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockRequireActionUser = vi.fn();
const mockCollectionFindFirst = vi.fn();
const mockSourceFindFirst = vi.fn();
const mockTagFindMany = vi.fn();
const mockTagCreateManyAndReturn = vi.fn();
const mockTagDeleteMany = vi.fn();
const mockSavedLinkFindFirst = vi.fn();
const mockSavedLinkCreate = vi.fn();
const mockSavedLinkUpdate = vi.fn();
const mockSavedLinkDeleteMany = vi.fn();
const mockLinkTagDeleteMany = vi.fn();
const mockLinkTagCreateMany = vi.fn();
const mockTransaction = vi.fn();
const mockQueryRaw = vi.fn();
const mockRevalidatePath = vi.fn();
const mockGetPrismaErrorCode = vi.fn();

const mockPrisma = {
  collection: {
    findFirst: (...args: unknown[]) => mockCollectionFindFirst(...args),
  },
  source: {
    findFirst: (...args: unknown[]) => mockSourceFindFirst(...args),
  },
  tag: {
    findMany: (...args: unknown[]) => mockTagFindMany(...args),
    createManyAndReturn: (...args: unknown[]) => mockTagCreateManyAndReturn(...args),
    deleteMany: (...args: unknown[]) => mockTagDeleteMany(...args),
  },
  savedLink: {
    findFirst: (...args: unknown[]) => mockSavedLinkFindFirst(...args),
    create: (...args: unknown[]) => mockSavedLinkCreate(...args),
    update: (...args: unknown[]) => mockSavedLinkUpdate(...args),
    deleteMany: (...args: unknown[]) => mockSavedLinkDeleteMany(...args),
  },
  linkTag: {
    deleteMany: (...args: unknown[]) => mockLinkTagDeleteMany(...args),
    createMany: (...args: unknown[]) => mockLinkTagCreateMany(...args),
  },
  $transaction: (arg: unknown) => mockTransaction(arg),
  $queryRaw: (...args: unknown[]) => mockQueryRaw(...args),
};

vi.mock('next/cache', () => ({
  revalidatePath: (...args: unknown[]) => mockRevalidatePath(...args),
}));

vi.mock('@/lib/auth/session', () => ({
  requireActionUser: () => mockRequireActionUser(),
}));

vi.mock('@/lib/db/prisma', async () => {
  const actual = await vi.importActual<typeof import('@/lib/db/prisma')>('@/lib/db/prisma');
  return {
    ...actual,
    getPrisma: () => mockPrisma,
    getPrismaErrorCode: (...args: unknown[]) => mockGetPrismaErrorCode(...args),
  };
});

import {
  createLinkAction,
  deleteLinkAction,
  moveLinkCollectionAction,
  toggleFavoriteLinkAction,
  togglePinLinkAction,
  updateLinkAction,
} from '@/lib/actions/links';
import { SAMPLE_SOURCE_URLS, TEST_IDS } from '../../fixtures/vault.fixture';

const SECOND_COLLECTION_ID = '550e8400-e29b-41d4-a716-446655440099';

describe('Link server actions (DB-optimized)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireActionUser.mockResolvedValue({ id: TEST_IDS.userId });
    mockGetPrismaErrorCode.mockReturnValue(undefined);
    mockTransaction.mockImplementation(async (arg: unknown) => {
      if (Array.isArray(arg)) {
        return Promise.all(arg);
      }
      throw new Error('Unexpected interactive $transaction call');
    });
  });

  it('creates a link with batched tags without opening an interactive transaction', async () => {
    mockCollectionFindFirst.mockResolvedValue({ id: TEST_IDS.collectionId });
    mockSourceFindFirst.mockResolvedValue({ id: TEST_IDS.sourceId });
    mockTagFindMany.mockResolvedValue([{ id: 'tag-existing', name: 'AI' }]);
    mockTagCreateManyAndReturn.mockResolvedValue([{ id: 'tag-new' }]);
    mockSavedLinkCreate.mockResolvedValue({ id: TEST_IDS.linkId });

    const res = await createLinkAction({
      url: SAMPLE_SOURCE_URLS.igWithTracking,
      collectionId: TEST_IDS.collectionId,
      sourceId: TEST_IDS.sourceId,
      sourceType: 'video',
      title: 'Great reel',
      tags: ['AI', ' design ', 'ai'],
      isFavorite: false,
      isPinned: false,
    });

    expect(res).toEqual({ success: true, data: { id: TEST_IDS.linkId } });
    expect(mockTransaction).not.toHaveBeenCalled();
    expect(mockTagFindMany).toHaveBeenCalledWith({
      where: {
        userId: TEST_IDS.userId,
        name: { in: ['ai', 'design'], mode: 'insensitive' },
      },
      select: { id: true, name: true },
    });
    expect(mockTagCreateManyAndReturn).toHaveBeenCalledWith({
      data: [{ userId: TEST_IDS.userId, name: 'design' }],
      select: { id: true },
    });
    expect(mockSavedLinkCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: TEST_IDS.userId,
        collectionId: TEST_IDS.collectionId,
        sourceId: TEST_IDS.sourceId,
        linkTags: {
          createMany: {
            data: [{ tagId: 'tag-existing' }, { tagId: 'tag-new' }],
            skipDuplicates: true,
          },
        },
      }),
      select: { id: true },
    });
  });

  it('returns an error on duplicate URL during create', async () => {
    mockCollectionFindFirst.mockResolvedValue({ id: TEST_IDS.collectionId });
    mockSavedLinkCreate.mockRejectedValue(new Error('Unique violation'));
    mockGetPrismaErrorCode.mockReturnValue('P2002');

    const res = await createLinkAction({
      url: SAMPLE_SOURCE_URLS.igCanonical,
      collectionId: TEST_IDS.collectionId,
      sourceType: 'video',
      tags: [],
      isFavorite: false,
      isPinned: false,
    });

    expect(res).toEqual({
      success: false,
      error: 'This URL is already saved in your library.',
    });
  });

  it('rejects non-existent collection or source before inserting', async () => {
    mockCollectionFindFirst.mockResolvedValue(null);
    const missingCol = await createLinkAction({
      url: SAMPLE_SOURCE_URLS.igCanonical,
      collectionId: TEST_IDS.collectionId,
      sourceType: 'video',
      tags: [],
      isFavorite: false,
      isPinned: false,
    });
    expect(missingCol).toEqual({
      success: false,
      error: 'Selected collection was not found.',
    });
    expect(mockSavedLinkCreate).not.toHaveBeenCalled();

    mockCollectionFindFirst.mockResolvedValue({ id: TEST_IDS.collectionId });
    mockSourceFindFirst.mockResolvedValue(null);
    const missingSrc = await createLinkAction({
      url: SAMPLE_SOURCE_URLS.igCanonical,
      collectionId: TEST_IDS.collectionId,
      sourceId: TEST_IDS.sourceId,
      sourceType: 'video',
      tags: [],
      isFavorite: false,
      isPinned: false,
    });
    expect(missingSrc).toEqual({
      success: false,
      error: 'Selected source was not found.',
    });
    expect(mockSavedLinkCreate).not.toHaveBeenCalled();
  });

  it('updates link tags with a batch array transaction and clears pin on collection move', async () => {
    mockSavedLinkFindFirst.mockResolvedValue({
      id: TEST_IDS.linkId,
      collectionId: TEST_IDS.collectionId,
    });
    mockCollectionFindFirst.mockResolvedValue({ id: SECOND_COLLECTION_ID });
    mockTagFindMany.mockResolvedValue([{ id: 'tag-1', name: 'productivity' }]);
    mockSavedLinkUpdate.mockResolvedValue({ id: TEST_IDS.linkId });
    mockLinkTagDeleteMany.mockResolvedValue({ count: 1 });
    mockLinkTagCreateMany.mockResolvedValue({ count: 1 });

    const res = await updateLinkAction({
      id: TEST_IDS.linkId,
      collectionId: SECOND_COLLECTION_ID,
      tags: ['productivity'],
    });

    expect(res).toEqual({ success: true });
    expect(mockTransaction).toHaveBeenCalledTimes(1);
    expect(Array.isArray(mockTransaction.mock.calls[0]?.[0])).toBe(true);
    expect(mockSavedLinkUpdate).toHaveBeenCalledWith({
      where: { id: TEST_IDS.linkId },
      data: expect.objectContaining({
        collectionId: SECOND_COLLECTION_ID,
        isPinned: false,
      }),
    });
    expect(mockLinkTagDeleteMany).toHaveBeenCalledWith({
      where: { linkId: TEST_IDS.linkId, tagId: { notIn: ['tag-1'] } },
    });
    expect(mockLinkTagCreateMany).toHaveBeenCalledWith({
      data: [{ linkId: TEST_IDS.linkId, tagId: 'tag-1' }],
      skipDuplicates: true,
    });
  });

  it('skips transactions when updating link fields without tags', async () => {
    mockSavedLinkFindFirst.mockResolvedValue({
      id: TEST_IDS.linkId,
      collectionId: TEST_IDS.collectionId,
    });
    mockSavedLinkUpdate.mockResolvedValue({ id: TEST_IDS.linkId });

    const res = await updateLinkAction({
      id: TEST_IDS.linkId,
      title: 'Updated title',
    });

    expect(res).toEqual({ success: true });
    expect(mockTransaction).not.toHaveBeenCalled();
    expect(mockSavedLinkUpdate).toHaveBeenCalledWith({
      where: { id: TEST_IDS.linkId },
      data: { title: 'Updated title' },
    });
  });

  it('moves a link across collections and clears isPinned', async () => {
    mockSavedLinkFindFirst.mockResolvedValue({
      id: TEST_IDS.linkId,
      collectionId: TEST_IDS.collectionId,
    });
    mockCollectionFindFirst.mockResolvedValue({ id: SECOND_COLLECTION_ID });
    mockSavedLinkUpdate.mockResolvedValue({ id: TEST_IDS.linkId });

    const res = await moveLinkCollectionAction(TEST_IDS.linkId, SECOND_COLLECTION_ID);

    expect(res).toEqual({ success: true });
    expect(mockSavedLinkUpdate).toHaveBeenCalledWith({
      where: { id: TEST_IDS.linkId },
      data: { collectionId: SECOND_COLLECTION_ID, isPinned: false },
    });
  });

  it('toggles favorite and pin atomically in a single query', async () => {
    mockQueryRaw.mockResolvedValueOnce([{ isFavorite: true, collectionId: TEST_IDS.collectionId }]);
    const fav = await toggleFavoriteLinkAction(TEST_IDS.linkId);
    expect(fav).toEqual({ success: true, data: { isFavorite: true } });

    mockQueryRaw.mockResolvedValueOnce([{ isPinned: true, collectionId: TEST_IDS.collectionId }]);
    const pin = await togglePinLinkAction(TEST_IDS.linkId);
    expect(pin).toEqual({ success: true, data: { isPinned: true } });

    const invalid = await toggleFavoriteLinkAction('not-a-uuid');
    expect(invalid).toEqual({ success: false, error: 'Saved link not found.' });
  });

  it('deletes a link and cleans orphan tags without an interactive transaction', async () => {
    mockSavedLinkDeleteMany.mockResolvedValue({ count: 1 });
    mockTagDeleteMany.mockResolvedValue({ count: 2 });

    const res = await deleteLinkAction(TEST_IDS.linkId);

    expect(res).toEqual({ success: true });
    expect(mockTransaction).not.toHaveBeenCalled();
    expect(mockSavedLinkDeleteMany).toHaveBeenCalledWith({
      where: { id: TEST_IDS.linkId, userId: TEST_IDS.userId },
    });
    expect(mockTagDeleteMany).toHaveBeenCalledWith({
      where: { userId: TEST_IDS.userId, linkTags: { none: {} } },
    });
  });
});
