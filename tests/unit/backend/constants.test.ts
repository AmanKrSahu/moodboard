import { describe, it, expect } from 'vitest';
import * as constants from '@/constants';
import { DEFAULT_COLLECTION_SEEDS, DEFAULT_SOURCE_SEEDS } from '../../../prisma/seed';
import {
  LUCIDE_ICON_NAMES,
  normalizeLucideIconName,
  resolveLucideIcon,
} from '@/components/collections/collection-icon';

describe('Application Constants & Collection Seeds', () => {
  it('exports protected routes and Kanban task columns', () => {
    expect(constants.PROTECTED_PREFIXES).toContain('/dashboard');
    expect(constants.AUTH_ROUTES).toEqual(['/login', '/register']);
    expect(constants.TASK_COLUMNS.map(c => c.id)).toEqual(['todo', 'in_progress', 'done']);
  });

  it('defines default collection seeds in prisma/seed.ts with valid Lucide icons', () => {
    const names = DEFAULT_COLLECTION_SEEDS.map(c => c.name);
    expect(names).toContain('Ideas & Inspiration');
    expect(names).toContain('Tech & Tools');
    expect(names).toContain('Uncategorized');
    expect(names.length).toBe(8);

    for (const seed of DEFAULT_COLLECTION_SEEDS) {
      expect(LUCIDE_ICON_NAMES).toContain(seed.icon);
      expect(resolveLucideIcon(seed.icon)).toBeDefined();
    }
  });

  it('defines default source seeds in prisma/seed.ts with valid Lucide icons', () => {
    const names = DEFAULT_SOURCE_SEEDS.map(s => s.name);
    expect(names).toContain('Instagram');
    expect(names).toContain('YouTube');
    expect(names).toContain('Substack');
    expect(DEFAULT_SOURCE_SEEDS.length).toBe(8);

    for (const seed of DEFAULT_SOURCE_SEEDS) {
      expect(LUCIDE_ICON_NAMES).toContain(seed.icon);
      expect(resolveLucideIcon(seed.icon)).toBeDefined();
    }
  });

  it('resolves any Lucide icon name including legacy kebab-case names', () => {
    expect(normalizeLucideIconName('Rocket')).toBe('Rocket');
    expect(normalizeLucideIconName('book-open')).toBe('BookOpen');
    expect(normalizeLucideIconName('library-big')).toBe('LibraryBig');
    expect(normalizeLucideIconName('non-existent-icon-xyz')).toBe('LibraryBig');
  });
});
