import { cache } from 'react';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { getAuth } from '@/lib/auth/auth';
import { DEFAULT_AVATAR_URL } from '@/constants/navigation.constant';
import type { User } from '@/types';

export interface SessionPayload {
  userId: string;
  email: string;
}

export const getSession = cache(async (): Promise<SessionPayload | null> => {
  const reqHeaders = await headers();
  const session = await getAuth().api.getSession({
    headers: reqHeaders,
  });

  if (!session?.user) {
    return null;
  }

  return {
    userId: session.user.id,
    email: session.user.email,
  };
});

/**
 * Retrieves the currently authenticated user via Better Auth's verified session.
 * Memoized per request with React.cache() to avoid duplicate auth/DB lookups.
 */
export const getCurrentUser = cache(async (): Promise<User | null> => {
  const reqHeaders = await headers();
  const session = await getAuth().api.getSession({
    headers: reqHeaders,
  });

  if (!session?.user) {
    return null;
  }

  return {
    id: session.user.id,
    name: session.user.name || session.user.email.split('@')[0] || 'User',
    email: session.user.email,
    image: session.user.image || DEFAULT_AVATAR_URL,
    createdAt: new Date(session.user.createdAt).toISOString(),
  };
});

/**
 * Use in Server Components/Pages to require authentication and redirect to /login if absent.
 */
export async function requireUser(): Promise<User> {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/login');
  }
  return user;
}

/**
 * Use in Server Actions to enforce authentication and return the verified user.
 */
export async function requireActionUser(): Promise<User> {
  const user = await getCurrentUser();
  if (!user) {
    throw new Error('Unauthorized. Please sign in to continue.');
  }
  return user;
}
