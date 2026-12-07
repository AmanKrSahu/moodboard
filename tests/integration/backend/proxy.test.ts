import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mockGetSessionCookie = vi.fn();
const mockGetSession = vi.fn();

vi.mock('better-auth/cookies', () => ({
  getSessionCookie: (...args: unknown[]) => mockGetSessionCookie(...args),
}));

vi.mock('@/lib/auth/auth', () => ({
  getAuth: () => ({
    api: {
      getSession: (...args: unknown[]) => mockGetSession(...args),
    },
  }),
}));

import { proxy } from '@/proxy';

describe('Auth proxy middleware', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('redirects unauthenticated requests on protected routes to /login with next param', async () => {
    mockGetSessionCookie.mockReturnValue(null);

    const req = new NextRequest('http://localhost:3000/dashboard');
    const res = await proxy(req);

    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe('http://localhost:3000/login?next=%2Fdashboard');
    expect(mockGetSession).not.toHaveBeenCalled();
  });

  it('redirects protected requests when session cookie is stale or invalid', async () => {
    mockGetSessionCookie.mockReturnValue('stale-cookie');
    mockGetSession.mockResolvedValue(null);

    const req = new NextRequest('http://localhost:3000/collections/abc');
    const res = await proxy(req);

    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe(
      'http://localhost:3000/login?next=%2Fcollections%2Fabc'
    );
  });

  it('allows valid signed-in sessions to reach /dashboard', async () => {
    mockGetSessionCookie.mockReturnValue('valid-cookie');
    mockGetSession.mockResolvedValue({ user: { id: 'u1', email: 'test@example.com' } });

    const req = new NextRequest('http://localhost:3000/dashboard');
    const res = await proxy(req);

    expect(res.status).toBe(200);
  });

  it('redirects signed-in users away from /login, but keeps /login open on stale cookies', async () => {
    mockGetSessionCookie.mockReturnValue('valid-cookie');
    mockGetSession.mockResolvedValue({ user: { id: 'u1', email: 'test@example.com' } });

    const signedInReq = new NextRequest('http://localhost:3000/login');
    const signedInRes = await proxy(signedInReq);
    expect(signedInRes.status).toBe(307);
    expect(signedInRes.headers.get('location')).toBe('http://localhost:3000/dashboard');

    mockGetSession.mockResolvedValue(null);
    const staleReq = new NextRequest('http://localhost:3000/login');
    const staleRes = await proxy(staleReq);
    expect(staleRes.status).toBe(200);
  });
});
