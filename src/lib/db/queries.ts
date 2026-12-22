import { getPrisma } from '@/lib/db/prisma';
import { backfillOrphanTasksToProject, ensureMiscellaneousProject } from '@/lib/db/projects';
import { DEFAULT_PROJECT_NAME } from '@/constants/projects.constant';
import type { Prisma, PrismaClient } from '@/generated/prisma/client';
import type {
  Collection,
  CollectionSourceCounts,
  CollectionSummary,
  DashboardData,
  Project,
  ProjectStatus,
  ProjectTaskCounts,
  SavedLink,
  Source,
  SourcePlatform,
  SourceType,
  Tag,
  Task,
  TaskPriority,
  TaskStatus,
} from '@/types';

type SourceWithCount = Prisma.SourceGetPayload<{
  include: { _count: { select: { savedLinks: true } } };
}>;

type LinkWithRelations = Prisma.SavedLinkGetPayload<{
  select: typeof LINK_SELECT;
}>;

type TaskWithRelations = Prisma.TaskGetPayload<{
  select: typeof TASK_SELECT;
}>;

const LINK_SELECT = {
  id: true,
  userId: true,
  collectionId: true,
  sourceId: true,
  url: true,
  sourceType: true,
  platform: true,
  title: true,
  description: true,
  thumbnailUrl: true,
  notes: true,
  isFavorite: true,
  isPinned: true,
  createdAt: true,
  updatedAt: true,
  collection: {
    select: { id: true, name: true, color: true, icon: true },
  },
  linkCollections: {
    select: {
      collection: {
        select: { id: true, name: true, color: true, icon: true },
      },
    },
    orderBy: { createdAt: 'asc' as const },
  },
  source: {
    select: { name: true, icon: true, color: true },
  },
  linkTags: {
    select: {
      tag: {
        select: { id: true, name: true },
      },
    },
  },
  tasks: {
    select: {
      id: true,
      title: true,
      status: true,
      priority: true,
      dueDate: true,
    },
    orderBy: { createdAt: 'desc' as const },
  },
} satisfies Prisma.SavedLinkSelect;

const TASK_SELECT = {
  id: true,
  userId: true,
  projectId: true,
  linkId: true,
  title: true,
  description: true,
  status: true,
  priority: true,
  dueDate: true,
  completedAt: true,
  createdAt: true,
  updatedAt: true,
  project: {
    select: { name: true, color: true, icon: true, isDefault: true },
  },
  link: {
    select: {
      title: true,
      url: true,
      platform: true,
      sourceType: true,
      sourceId: true,
      collection: {
        select: { id: true, name: true, color: true, icon: true },
      },
      linkCollections: {
        select: {
          collection: {
            select: { id: true, name: true, color: true, icon: true },
          },
        },
        orderBy: { createdAt: 'asc' as const },
      },
      source: {
        select: { name: true },
      },
    },
  },
} satisfies Prisma.TaskSelect;

function buildCollectionSummaries(
  primary: CollectionSummary,
  memberships: Array<{ collection: CollectionSummary }>
): CollectionSummary[] {
  const seen = new Set<string>([primary.id]);
  const extras: CollectionSummary[] = [];
  for (const m of memberships) {
    if (!seen.has(m.collection.id)) {
      seen.add(m.collection.id);
      extras.push(m.collection);
    }
  }
  extras.sort((a, b) => a.name.localeCompare(b.name));
  return [primary, ...extras];
}

function mapSource(row: SourceWithCount): Source {
  return {
    id: row.id,
    userId: row.userId,
    name: row.name,
    sourceType: (row.sourceType as SourceType | null) ?? null,
    domains: row.domains,
    icon: row.icon,
    color: row.color,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    linkCount: row._count.savedLinks,
  };
}

function mapCollection(
  row: Prisma.CollectionGetPayload<{
    select: {
      id: true;
      userId: true;
      name: true;
      description: true;
      icon: true;
      color: true;
      createdAt: true;
      updatedAt: true;
    };
  }>,
  sourceCounts?: CollectionSourceCounts
): Collection {
  const counts = sourceCounts ?? { video: 0, post: 0, reading: 0 };
  return {
    id: row.id,
    userId: row.userId,
    name: row.name,
    description: row.description,
    icon: row.icon,
    color: row.color,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    itemCount: counts.video + counts.post + counts.reading,
    sourceCounts: counts,
  };
}

function mapLink(row: LinkWithRelations): SavedLink {
  const collections = buildCollectionSummaries(row.collection, row.linkCollections);
  return {
    id: row.id,
    userId: row.userId,
    collectionId: row.collectionId,
    collectionName: row.collection.name,
    collectionColor: row.collection.color,
    collectionIcon: row.collection.icon,
    collections,
    sourceId: row.sourceId,
    sourceName: row.source?.name ?? null,
    sourceIcon: row.source?.icon ?? null,
    sourceColor: row.source?.color ?? null,
    url: row.url,
    sourceType: row.sourceType as SourceType,
    platform: row.platform as SourcePlatform,
    title: row.title,
    description: row.description,
    thumbnailUrl: row.thumbnailUrl,
    notes: row.notes,
    isFavorite: row.isFavorite,
    isPinned: row.isPinned,
    tags: row.linkTags
      .map(lt => ({ id: lt.tag.id, name: lt.tag.name }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    tasks: row.tasks.map(tk => ({
      id: tk.id,
      title: tk.title,
      status: tk.status as TaskStatus,
      priority: tk.priority as TaskPriority,
      dueDate: tk.dueDate ? tk.dueDate.toISOString() : null,
    })),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function mapTask(row: TaskWithRelations): Task {
  return {
    id: row.id,
    userId: row.userId,
    projectId: row.projectId ?? null,
    projectName: row.project?.name ?? null,
    projectColor: row.project?.color ?? null,
    projectIcon: row.project?.icon ?? null,
    projectIsDefault: row.project?.isDefault ?? false,
    linkId: row.linkId,
    linkTitle: row.link?.title ?? null,
    linkUrl: row.link?.url ?? null,
    linkPlatform: (row.link?.platform as SourcePlatform | undefined) ?? null,
    linkSourceType: (row.link?.sourceType as SourceType | undefined) ?? null,
    linkSourceId: row.link?.sourceId ?? null,
    linkSourceName: row.link?.source?.name ?? null,
    collectionId: row.link?.collection.id ?? null,
    collectionName: row.link?.collection.name ?? null,
    collectionColor: row.link?.collection.color ?? null,
    collections: row.link
      ? buildCollectionSummaries(row.link.collection, row.link.linkCollections)
      : [],
    title: row.title,
    description: row.description,
    status: row.status as TaskStatus,
    priority: row.priority as TaskPriority,
    dueDate: row.dueDate ? row.dueDate.toISOString() : null,
    completedAt: row.completedAt ? row.completedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function getUserSources(userId: string): Promise<Source[]> {
  const prisma = getPrisma();
  const rows = await prisma.source.findMany({
    where: { userId },
    include: {
      _count: {
        select: { savedLinks: true },
      },
    },
    orderBy: { name: 'asc' },
  });

  return rows.map(mapSource).sort((a, b) => {
    const aHasDomains = (a.domains ?? '').trim().length > 0 ? 0 : 1;
    const bHasDomains = (b.domains ?? '').trim().length > 0 ? 0 : 1;
    if (aHasDomains !== bHasDomains) return aHasDomains - bHasDomains;
    return a.name.localeCompare(b.name);
  });
}

export async function getUserCollections(userId: string): Promise<Collection[]> {
  const prisma = getPrisma();
  const [rows, groupedCounts] = await Promise.all([
    prisma.collection.findMany({
      where: { userId },
      select: {
        id: true,
        userId: true,
        name: true,
        description: true,
        icon: true,
        color: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: { name: 'asc' },
    }),
    prisma.$queryRaw<Array<{ collectionId: string; sourceType: SourceType; count: number }>>`
      SELECT
        lc.collection_id AS "collectionId",
        sl.source_type AS "sourceType",
        COUNT(*)::int AS count
      FROM link_collections lc
      INNER JOIN saved_links sl ON sl.id = lc.link_id
      WHERE sl.user_id = ${userId}::uuid
      GROUP BY lc.collection_id, sl.source_type
    `,
  ]);

  const countsMap = new Map<string, CollectionSourceCounts>();
  for (const entry of groupedCounts) {
    const existing = countsMap.get(entry.collectionId) ?? { video: 0, post: 0, reading: 0 };
    existing[entry.sourceType] = entry.count;
    countsMap.set(entry.collectionId, existing);
  }

  rows.sort((a, b) => {
    const aUncat = a.name.toLowerCase() === 'uncategorized' ? 1 : 0;
    const bUncat = b.name.toLowerCase() === 'uncategorized' ? 1 : 0;
    if (aUncat !== bUncat) return aUncat - bUncat;
    return a.name.localeCompare(b.name);
  });

  return rows.map(row => mapCollection(row, countsMap.get(row.id)));
}

export async function getCollectionById(
  userId: string,
  collectionId: string
): Promise<Collection | null> {
  const prisma = getPrisma();
  const [row, groupedCounts] = await Promise.all([
    prisma.collection.findFirst({
      where: { id: collectionId, userId },
      select: {
        id: true,
        userId: true,
        name: true,
        description: true,
        icon: true,
        color: true,
        createdAt: true,
        updatedAt: true,
      },
    }),
    prisma.$queryRaw<Array<{ sourceType: SourceType; count: number }>>`
      SELECT
        sl.source_type AS "sourceType",
        COUNT(*)::int AS count
      FROM link_collections lc
      INNER JOIN saved_links sl ON sl.id = lc.link_id
      WHERE sl.user_id = ${userId}::uuid AND lc.collection_id = ${collectionId}::uuid
      GROUP BY sl.source_type
    `,
  ]);

  if (!row) return null;

  const sourceCounts: CollectionSourceCounts = { video: 0, post: 0, reading: 0 };
  for (const entry of groupedCounts) {
    sourceCounts[entry.sourceType] = entry.count;
  }

  return mapCollection(row, sourceCounts);
}

export async function getUserLinks(
  userId: string,
  options?: {
    collectionId?: string;
    favoritesOnly?: boolean;
    sourceType?: SourceType;
    sourceId?: string;
  }
): Promise<SavedLink[]> {
  const prisma = getPrisma();
  const rows = await prisma.savedLink.findMany({
    where: {
      userId,
      ...(options?.collectionId
        ? { linkCollections: { some: { collectionId: options.collectionId } } }
        : {}),
      ...(options?.favoritesOnly ? { isFavorite: true } : {}),
      ...(options?.sourceType ? { sourceType: options.sourceType } : {}),
      ...(options?.sourceId ? { sourceId: options.sourceId } : {}),
    },
    select: LINK_SELECT,
    orderBy: options?.collectionId
      ? [{ isPinned: 'desc' }, { createdAt: 'desc' }]
      : { createdAt: 'desc' },
  });

  return rows.map(mapLink);
}

export async function getLinkById(userId: string, linkId: string): Promise<SavedLink | null> {
  const prisma = getPrisma();
  const row = await prisma.savedLink.findFirst({
    where: { id: linkId, userId },
    select: LINK_SELECT,
  });

  return row ? mapLink(row) : null;
}

export async function getUserTags(userId: string): Promise<Tag[]> {
  const prisma = getPrisma();
  const rows = await prisma.tag.findMany({
    where: {
      userId,
      linkTags: { some: {} },
    },
    select: {
      id: true,
      name: true,
    },
    orderBy: { name: 'asc' },
  });

  return rows;
}

function mapProject(
  row: Prisma.ProjectGetPayload<object>,
  taskCounts?: ProjectTaskCounts
): Project {
  return {
    id: row.id,
    userId: row.userId,
    name: row.name,
    description: row.description,
    icon: row.icon,
    color: row.color,
    status: (row.status as ProjectStatus) || 'active',
    isDefault: row.isDefault,
    dueDate: row.dueDate ? row.dueDate.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    taskCounts: taskCounts ?? {
      total: 0,
      todo: 0,
      in_progress: 0,
      done: 0,
      overdue: 0,
    },
  };
}

async function loadProjectsWithCounts(prisma: PrismaClient, userId: string, todayStart: Date) {
  return Promise.all([
    prisma.project.findMany({
      where: { userId },
      orderBy: { name: 'asc' },
    }),
    prisma.task.groupBy({
      by: ['projectId', 'status'],
      where: { userId },
      _count: { _all: true },
    }),
    prisma.task.groupBy({
      by: ['projectId'],
      where: {
        userId,
        projectId: { not: null },
        status: { in: ['todo', 'in_progress'] },
        dueDate: { lt: todayStart },
      },
      _count: { _all: true },
    }),
  ]);
}

export async function getUserProjects(userId: string): Promise<Project[]> {
  const prisma = getPrisma();
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  let [rows, groupedCounts, overdueGrouped] = await loadProjectsWithCounts(
    prisma,
    userId,
    todayStart
  );

  // Only ensure the default project / backfill orphan tasks when actually needed,
  // avoiding a write query on every read of /projects and /dashboard.
  const hasDefaultProject = rows.some(
    row => row.isDefault || row.name.trim().toLowerCase() === DEFAULT_PROJECT_NAME.toLowerCase()
  );
  const hasOrphanTasks = groupedCounts.some(entry => entry.projectId === null);
  if (!hasDefaultProject || hasOrphanTasks) {
    const defaultProject = await ensureMiscellaneousProject(prisma, userId);
    if (hasOrphanTasks) {
      await backfillOrphanTasksToProject(prisma, userId, defaultProject.id);
    }
    [rows, groupedCounts, overdueGrouped] = await loadProjectsWithCounts(
      prisma,
      userId,
      todayStart
    );
  }

  const countsMap = new Map<string, ProjectTaskCounts>();
  for (const entry of groupedCounts) {
    if (!entry.projectId) continue;
    const existing = countsMap.get(entry.projectId) ?? {
      total: 0,
      todo: 0,
      in_progress: 0,
      done: 0,
      overdue: 0,
    };
    const count = entry._count._all;
    existing.total += count;
    if (entry.status === 'todo' || entry.status === 'in_progress' || entry.status === 'done') {
      existing[entry.status] += count;
    }
    countsMap.set(entry.projectId, existing);
  }

  for (const entry of overdueGrouped) {
    if (!entry.projectId) continue;
    const existing = countsMap.get(entry.projectId) ?? {
      total: 0,
      todo: 0,
      in_progress: 0,
      done: 0,
      overdue: 0,
    };
    existing.overdue = entry._count._all;
    countsMap.set(entry.projectId, existing);
  }

  rows.sort((a, b) => {
    const aDef = a.isDefault ? 1 : 0;
    const bDef = b.isDefault ? 1 : 0;
    if (aDef !== bDef) return aDef - bDef;
    return a.name.localeCompare(b.name);
  });

  return rows.map(row => mapProject(row, countsMap.get(row.id)));
}

export async function getProjectById(userId: string, projectId: string): Promise<Project | null> {
  const prisma = getPrisma();
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  const [row, groupedCounts, overdueCount] = await Promise.all([
    prisma.project.findFirst({
      where: { id: projectId, userId },
    }),
    prisma.task.groupBy({
      by: ['status'],
      where: { userId, projectId },
      _count: { _all: true },
    }),
    prisma.task.count({
      where: {
        userId,
        projectId,
        status: { in: ['todo', 'in_progress'] },
        dueDate: { lt: todayStart },
      },
    }),
  ]);

  if (!row) return null;

  const taskCounts: ProjectTaskCounts = {
    total: 0,
    todo: 0,
    in_progress: 0,
    done: 0,
    overdue: overdueCount,
  };
  for (const entry of groupedCounts) {
    const count = entry._count._all;
    taskCounts.total += count;
    if (entry.status === 'todo' || entry.status === 'in_progress' || entry.status === 'done') {
      taskCounts[entry.status] += count;
    }
  }

  return mapProject(row, taskCounts);
}

export async function getUserTasks(userId: string): Promise<Task[]> {
  const prisma = getPrisma();
  let rows = await prisma.task.findMany({
    where: { userId },
    select: TASK_SELECT,
    orderBy: [{ dueDate: 'asc' }, { createdAt: 'desc' }],
  });

  if (rows.some(row => !row.projectId)) {
    const defaultProject = await ensureMiscellaneousProject(prisma, userId);
    await backfillOrphanTasksToProject(prisma, userId, defaultProject.id);
    rows = await prisma.task.findMany({
      where: { userId },
      select: TASK_SELECT,
      orderBy: [{ dueDate: 'asc' }, { createdAt: 'desc' }],
    });
  }

  const statusOrder: Record<string, number> = {
    in_progress: 0,
    todo: 1,
    done: 2,
  };

  rows.sort((a, b) => {
    const sDiff = (statusOrder[a.status] ?? 9) - (statusOrder[b.status] ?? 9);
    if (sDiff !== 0) return sDiff;
    if (a.dueDate && b.dueDate) {
      return a.dueDate.getTime() - b.dueDate.getTime();
    }
    if (a.dueDate) return -1;
    if (b.dueDate) return 1;
    return b.createdAt.getTime() - a.createdAt.getTime();
  });

  return rows.map(mapTask);
}

export async function getTasksByLinkId(userId: string, linkId: string): Promise<Task[]> {
  const prisma = getPrisma();
  const rows = await prisma.task.findMany({
    where: { userId, linkId },
    select: TASK_SELECT,
    orderBy: { createdAt: 'desc' },
  });

  return rows.map(mapTask);
}

export async function getDashboardData(userId: string): Promise<DashboardData> {
  const prisma = getPrisma();
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const nextWeekEnd = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 7,
    23,
    59,
    59,
    999
  );

  // Collapsed from 20 queries (including an unconditional write) into 10 parallel read-only queries.
  const [
    linkStatsRows,
    taskStatsRows,
    recentlySavedRows,
    openTaskRows,
    collections,
    projects,
    sources,
  ] = await Promise.all([
    prisma.$queryRaw<
      Array<{
        total: number;
        favorite: number;
        pinned: number;
        unannotated: number;
        video: number;
        post: number;
        reading: number;
      }>
    >`
      SELECT
        COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE is_favorite)::int AS favorite,
        COUNT(*) FILTER (WHERE is_pinned)::int AS pinned,
        COUNT(*) FILTER (WHERE notes IS NULL OR notes = '')::int AS unannotated,
        COUNT(*) FILTER (WHERE source_type = 'video')::int AS video,
        COUNT(*) FILTER (WHERE source_type = 'post')::int AS post,
        COUNT(*) FILTER (WHERE source_type = 'reading')::int AS reading
      FROM saved_links
      WHERE user_id = ${userId}::uuid
    `,
    prisma.$queryRaw<
      Array<{ pending: number; overdue: number; dueSoon: number; completed: number }>
    >`
      SELECT
        COUNT(*) FILTER (WHERE status IN ('todo', 'in_progress'))::int AS pending,
        COUNT(*) FILTER (WHERE status IN ('todo', 'in_progress') AND due_date < ${todayStart})::int AS overdue,
        COUNT(*) FILTER (WHERE status IN ('todo', 'in_progress') AND due_date >= ${todayStart} AND due_date <= ${nextWeekEnd})::int AS "dueSoon",
        COUNT(*) FILTER (WHERE status = 'done')::int AS completed
      FROM tasks
      WHERE user_id = ${userId}::uuid
    `,
    prisma.savedLink.findMany({
      where: { userId },
      select: LINK_SELECT,
      orderBy: { createdAt: 'desc' },
      take: 4,
    }),
    prisma.task.findMany({
      where: {
        userId,
        status: { in: ['todo', 'in_progress'] },
      },
      select: TASK_SELECT,
      orderBy: { createdAt: 'desc' },
      take: 15,
    }),
    getUserCollections(userId),
    getUserProjects(userId),
    getUserSources(userId),
  ]);

  const linkStats = linkStatsRows[0] ?? {
    total: 0,
    favorite: 0,
    pinned: 0,
    unannotated: 0,
    video: 0,
    post: 0,
    reading: 0,
  };
  const taskStats = taskStatsRows[0] ?? { pending: 0, overdue: 0, dueSoon: 0, completed: 0 };

  const categoryCounts: CollectionSourceCounts = {
    video: linkStats.video,
    post: linkStats.post,
    reading: linkStats.reading,
  };

  const totalLinks = linkStats.total;
  const favoriteLinks = linkStats.favorite;
  const pinnedLinks = linkStats.pinned;
  const unannotatedLinks = linkStats.unannotated;
  const totalCollections = collections.length;
  const pendingTasks = taskStats.pending;
  const overdueTasks = taskStats.overdue;
  const dueSoonTasks = taskStats.dueSoon;
  const completedTasks = taskStats.completed;

  const topSources = sources
    .filter(src => src.linkCount > 0)
    .sort((a, b) => b.linkCount - a.linkCount || a.name.localeCompare(b.name))
    .slice(0, 6)
    .map(src => ({
      id: src.id,
      name: src.name,
      icon: src.icon,
      color: src.color,
      count: src.linkCount,
    }));

  const sortedActionTasks = openTaskRows
    .map(mapTask)
    .sort((a, b) => {
      if (a.dueDate && b.dueDate) {
        return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
      }
      if (a.dueDate) return -1;
      if (b.dueDate) return 1;
      if (a.status !== b.status) {
        return a.status === 'in_progress' ? -1 : 1;
      }
      return 0;
    })
    .slice(0, 4);

  const activeProjects = projects.filter(p => p.status === 'active').length;
  const onHoldProjects = projects.filter(p => p.status === 'on_hold').length;
  const completedProjects = projects.filter(p => p.status === 'completed').length;

  return {
    stats: {
      totalLinks,
      favoriteLinks,
      pinnedLinks,
      unannotatedLinks,
      totalCollections,
      totalProjects: projects.length,
      activeProjects,
      onHoldProjects,
      completedProjects,
      pendingTasks,
      overdueTasks,
      dueSoonTasks,
      completedTasks,
    },
    categoryCounts,
    topSources,
    recentlySavedLinks: recentlySavedRows.map(mapLink),
    actionTasks: sortedActionTasks,
    collections,
    projects,
  };
}
