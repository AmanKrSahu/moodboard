import { describe, it, expect, afterEach } from 'vitest';
import { GET } from '@/app/api/health/route';

describe('GET /api/health', () => {
  const originalDatabaseUrl = process.env.DATABASE_URL;

  afterEach(() => {
    if (originalDatabaseUrl === undefined) {
      delete process.env.DATABASE_URL;
    } else {
      process.env.DATABASE_URL = originalDatabaseUrl;
    }
  });

  it('returns 500 when DATABASE_URL is not configured', async () => {
    delete process.env.DATABASE_URL;
    const response = await GET();
    const payload = await response.json();
    expect(response.status).toBe(500);
    expect(payload).toEqual({ ok: false, error: 'DATABASE_URL is not configured' });
  });
});
