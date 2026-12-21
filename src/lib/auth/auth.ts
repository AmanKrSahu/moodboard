import { betterAuth } from 'better-auth';
import { nextCookies } from 'better-auth/next-js';
import { prismaAdapter } from '@better-auth/prisma-adapter';
import type { PrismaClient } from '@/generated/prisma/client';
import { getPrisma } from '@/lib/db/prisma';
import { DEFAULT_AVATAR_URL } from '@/constants/navigation.constant';
import {
  seedDefaultCollectionsForUser,
  seedDefaultProjectsForUser,
  seedDefaultSourcesForUser,
} from '../../../prisma/seed';

function createBetterAuthInstance() {
  const secret = process.env.BETTER_AUTH_SECRET;
  const isBuildPhase = process.env.NEXT_PHASE === 'phase-production-build';
  if (!secret && process.env.NODE_ENV === 'production' && !isBuildPhase) {
    throw new Error('BETTER_AUTH_SECRET environment variable must be set in production.');
  }

  const prisma = getPrisma();

  return betterAuth({
    appName: 'Moodboard',
    baseURL: process.env.BETTER_AUTH_URL || process.env.NEXT_PUBLIC_APP_URL,
    secret: secret || 'moodboard-dev-better-auth-secret-change-in-production-32ch',
    database: prismaAdapter(prisma, {
      provider: 'postgresql',
    }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      autoSignIn: true,
      requireEmailVerification: false,
    },
    session: {
      expiresIn: 60 * 60 * 24 * 7, // 7 days
      updateAge: 60 * 60 * 24, // refresh daily on activity
      cookieCache: {
        enabled: true,
        maxAge: 5 * 60,
      },
    },
    rateLimit: {
      enabled: true,
      window: 60,
      max: 100,
    },
    advanced: {
      database: {
        generateId: 'uuid',
      },
      useSecureCookies: process.env.NODE_ENV === 'production',
      defaultCookieAttributes: {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
      },
    },
    databaseHooks: {
      user: {
        create: {
          before: async user => ({
            data: {
              ...user,
              image: user.image || DEFAULT_AVATAR_URL,
            },
          }),
          after: async user => {
            await Promise.all([
              seedDefaultCollectionsForUser(prisma, user.id),
              seedDefaultSourcesForUser(prisma, user.id),
              seedDefaultProjectsForUser(prisma, user.id),
            ]);
          },
        },
      },
    },
    plugins: [nextCookies()],
  });
}

type BetterAuthInstance = ReturnType<typeof createBetterAuthInstance>;
let cachedAuth: BetterAuthInstance | null = null;
let cachedAuthPrisma: PrismaClient | null = null;

export function getAuth(): BetterAuthInstance {
  const prisma = getPrisma();
  if (!cachedAuth || cachedAuthPrisma !== prisma) {
    cachedAuth = createBetterAuthInstance();
    cachedAuthPrisma = prisma;
  }
  return cachedAuth;
}
