import path from 'node:path';
import { config as loadEnv } from 'dotenv';
import { PrismaNeon } from '@prisma/adapter-neon';
import { PrismaClient } from '../src/generated/prisma/client';

export interface CollectionSeedTemplate {
  name: string;
  description: string;
  icon: string;
  color: string;
}

export interface SourceSeedTemplate {
  name: string;
  sourceType?: 'video' | 'post' | 'reading' | null;
  domains: string;
  icon: string;
  color: string;
}

export const DEFAULT_SOURCE_SEEDS: SourceSeedTemplate[] = [
  {
    name: 'Instagram',
    domains: 'instagram.com',
    icon: 'Camera',
    color: '#E1306C',
  },
  {
    name: 'YouTube',
    domains: 'youtube.com',
    icon: 'Play',
    color: '#EF4444',
  },
  {
    name: 'TikTok',
    domains: 'tiktok.com',
    icon: 'Film',
    color: '#14B8A6',
  },
  {
    name: 'X / Twitter',
    domains: 'x.com',
    icon: 'MessageSquare',
    color: '#0EA5E9',
  },
  {
    name: 'LinkedIn',
    domains: 'linkedin.com',
    icon: 'Briefcase',
    color: '#2563EB',
  },
  {
    name: 'Medium',
    domains: 'medium.com',
    icon: 'BookOpen',
    color: '#10B981',
  },
  {
    name: 'Substack',
    domains: 'substack.com',
    icon: 'Newspaper',
    color: '#F97316',
  },
  {
    name: 'Web Article',
    domains: '',
    icon: 'Globe',
    color: '#64748B',
  },
];

export interface ProjectSeedTemplate {
  name: string;
  description: string;
  icon: string;
  color: string;
  status: 'active' | 'on_hold' | 'completed';
  isDefault: boolean;
}

export const DEFAULT_PROJECT_SEEDS: ProjectSeedTemplate[] = [
  {
    name: 'Miscellaneous',
    description: 'Default project for general and unassigned tasks.',
    icon: 'Inbox',
    color: '#64748B',
    status: 'active',
    isDefault: true,
  },
];

export const DEFAULT_COLLECTION_SEEDS: CollectionSeedTemplate[] = [
  {
    name: 'Ideas & Inspiration',
    description: 'Creative references, interesting concepts, and sparks to revisit.',
    icon: 'Lightbulb',
    color: '#F59E0B',
  },
  {
    name: 'Tech & Tools',
    description: 'Useful apps, software, AI tools, and practical workflows.',
    icon: 'Cpu',
    color: '#6366F1',
  },
  {
    name: 'Learning & Guides',
    description: 'Tutorials, articles, explainers, and deep-dive resources.',
    icon: 'BookOpen',
    color: '#0EA5E9',
  },
  {
    name: 'Career & Work',
    description: 'Professional insights, writing tips, and work frameworks.',
    icon: 'Briefcase',
    color: '#8B5CF6',
  },
  {
    name: 'Health & Fitness',
    description: 'Workouts, nutrition, habits, and everyday wellbeing.',
    icon: 'Dumbbell',
    color: '#EF4444',
  },
  {
    name: 'Travel & Places',
    description: 'Destinations, itineraries, cafes, and spots to visit.',
    icon: 'Compass',
    color: '#10B981',
  },
  {
    name: 'Watch & Read Later',
    description: 'Videos, essays, and threads queued up for later.',
    icon: 'Bookmark',
    color: '#EC4899',
  },
  {
    name: 'Uncategorized',
    description: 'Quick captures and links waiting to be organized.',
    icon: 'Inbox',
    color: '#64748B',
  },
];

/**
 * Seeds default collections with icons for a specific user, skipping any collection
 * name that already exists for that user.
 */
export async function seedDefaultCollectionsForUser(
  prisma: PrismaClient,
  userId: string
): Promise<number> {
  const existing = await prisma.collection.findMany({
    where: { userId },
    select: { name: true },
  });

  const existingNames = new Set(existing.map(col => col.name.trim().toLowerCase()));
  const missing = DEFAULT_COLLECTION_SEEDS.filter(
    col => !existingNames.has(col.name.trim().toLowerCase())
  );

  if (missing.length === 0) {
    return 0;
  }

  const result = await prisma.collection.createMany({
    data: missing.map(col => ({
      userId,
      name: col.name,
      description: col.description,
      icon: col.icon,
      color: col.color,
    })),
  });

  return result.count;
}

/**
 * Seeds default sources for a specific user, skipping any source name that already exists.
 */
export async function seedDefaultSourcesForUser(
  prisma: PrismaClient,
  userId: string
): Promise<number> {
  const existing = await prisma.source.findMany({
    where: { userId },
    select: { name: true },
  });

  const existingNames = new Set(existing.map(src => src.name.trim().toLowerCase()));
  const missing = DEFAULT_SOURCE_SEEDS.filter(
    src => !existingNames.has(src.name.trim().toLowerCase())
  );

  if (missing.length === 0) {
    return 0;
  }

  const result = await prisma.source.createMany({
    data: missing.map(src => ({
      userId,
      name: src.name,
      sourceType: src.sourceType ?? null,
      domains: src.domains || null,
      icon: src.icon,
      color: src.color,
    })),
  });

  return result.count;
}

/**
 * Seeds default projects (e.g. built-in Miscellaneous) for a specific user.
 */
export async function seedDefaultProjectsForUser(
  prisma: PrismaClient,
  userId: string
): Promise<number> {
  const existing = await prisma.project.findMany({
    where: { userId },
    select: { name: true, isDefault: true },
  });

  const existingNames = new Set(existing.map(proj => proj.name.trim().toLowerCase()));
  const hasDefault = existing.some(proj => proj.isDefault);
  const missing = DEFAULT_PROJECT_SEEDS.filter(
    proj => !(proj.isDefault && hasDefault) && !existingNames.has(proj.name.trim().toLowerCase())
  );

  if (missing.length === 0) {
    return 0;
  }

  const result = await prisma.project.createMany({
    data: missing.map(proj => ({
      userId,
      name: proj.name,
      description: proj.description,
      icon: proj.icon,
      color: proj.color,
      status: proj.status,
      isDefault: proj.isDefault,
    })),
    skipDuplicates: true,
  });

  return result.count;
}

function getCliUserTarget(): string | undefined {
  const arg = process.argv.find(item => item.startsWith('--user='));
  if (arg) {
    return arg.slice('--user='.length).trim() || undefined;
  }
  const flagIdx = process.argv.indexOf('--user');
  if (flagIdx !== -1 && process.argv[flagIdx + 1]) {
    return process.argv[flagIdx + 1].trim() || undefined;
  }
  return process.env.SEED_USER_ID?.trim() || process.env.SEED_USER_EMAIL?.trim() || undefined;
}

async function runSeedCli() {
  loadEnv({ path: path.resolve(process.cwd(), '.env.local') });
  loadEnv({ path: path.resolve(process.cwd(), '.env') });

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error('DATABASE_URL environment variable is required to run prisma/seed.ts.');
  }

  const adapter = new PrismaNeon({ connectionString: databaseUrl });
  const prisma = new PrismaClient({ adapter });

  try {
    const target = getCliUserTarget();

    if (target) {
      const user = await prisma.user.findFirst({
        where: target.includes('@') ? { email: target } : { id: target },
        select: { id: true, email: true },
      });
      if (!user) {
        throw new Error(`No user found matching "${target}".`);
      }
      const createdCollections = await seedDefaultCollectionsForUser(prisma, user.id);
      const createdSources = await seedDefaultSourcesForUser(prisma, user.id);
      const createdProjects = await seedDefaultProjectsForUser(prisma, user.id);
      console.log(
        `Seeded ${createdCollections} collection(s), ${createdSources} source(s), and ${createdProjects} project(s) for ${user.email}.`
      );
      return;
    }

    const usersNeedingSeeds = await prisma.user.findMany({
      where: {
        OR: [
          { collections: { none: {} } },
          { sources: { none: {} } },
          { projects: { none: { isDefault: true } } },
        ],
      },
      select: { id: true, email: true },
    });

    if (usersNeedingSeeds.length === 0) {
      console.log(
        'No users needing default collections, sources, or projects found. Pass --user=<email|id> to target a user.'
      );
      return;
    }

    let totalCollections = 0;
    let totalSources = 0;
    let totalProjects = 0;
    for (const user of usersNeedingSeeds) {
      const colCount = await seedDefaultCollectionsForUser(prisma, user.id);
      const srcCount = await seedDefaultSourcesForUser(prisma, user.id);
      const projCount = await seedDefaultProjectsForUser(prisma, user.id);
      totalCollections += colCount;
      totalSources += srcCount;
      totalProjects += projCount;
      console.log(
        `Seeded ${colCount} collection(s), ${srcCount} source(s), and ${projCount} project(s) for ${user.email}.`
      );
    }
    console.log(
      `Done. Created ${totalCollections} collection(s), ${totalSources} source(s), and ${totalProjects} project(s).`
    );
  } finally {
    await prisma.$disconnect();
  }
}

const isDirectCliExecution =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  process.argv.some(arg => arg.replace(/\\/g, '/').endsWith('prisma/seed.ts'));

if (isDirectCliExecution) {
  runSeedCli().catch(error => {
    console.error('Seed failed:', error);
    process.exitCode = 1;
  });
}
