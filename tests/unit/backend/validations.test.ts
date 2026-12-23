import { describe, it, expect } from 'vitest';
import { loginSchema, registerSchema } from '@/lib/validations/auth';
import { collectionSchema } from '@/lib/validations/collection';
import { projectSchema } from '@/lib/validations/project';
import { createLinkSchema } from '@/lib/validations/link';
import { sourceSchema } from '@/lib/validations/source';
import { createTaskSchema } from '@/lib/validations/task';
import { SAMPLE_SOURCE_URLS, TEST_IDS } from '../../fixtures/vault.fixture';

describe('Zod Validation Schemas', () => {
  it('validates login credentials and registration names, email, and password', () => {
    expect(
      loginSchema.safeParse({
        email: 'user@example.com',
        password: 'password123',
      }).success
    ).toBe(true);

    expect(
      registerSchema.safeParse({
        firstName: 'Jane',
        lastName: 'Doe',
        email: 'user@example.com',
        password: 'password123',
      }).success
    ).toBe(true);

    expect(
      registerSchema.safeParse({
        firstName: '',
        lastName: 'Doe',
        email: 'user@example.com',
        password: 'password123',
      }).success
    ).toBe(false);

    expect(
      registerSchema.safeParse({
        firstName: 'Jane',
        lastName: 'Doe',
        email: 'user@example.com',
        password: 'short',
      }).success
    ).toBe(false);
  });

  it('validates collections, saved links across source types, and tasks', () => {
    expect(
      collectionSchema.safeParse({
        name: 'AI & Tech',
        color: '#6366F1',
      }).success
    ).toBe(true);

    expect(
      createLinkSchema.safeParse({
        url: SAMPLE_SOURCE_URLS.igCanonical,
        sourceType: 'video',
        sourceId: TEST_IDS.sourceId,
        collectionId: TEST_IDS.collectionId,
        tags: ['ai', 'agents'],
      }).success
    ).toBe(true);

    expect(
      createLinkSchema.safeParse({
        url: SAMPLE_SOURCE_URLS.igCanonical,
        sourceType: 'video',
        collectionId: TEST_IDS.collectionId,
      }).success
    ).toBe(false);

    expect(
      createLinkSchema.safeParse({
        url: SAMPLE_SOURCE_URLS.igCanonical,
        sourceId: TEST_IDS.sourceId,
        collectionId: TEST_IDS.collectionId,
      }).success
    ).toBe(false);

    expect(
      createLinkSchema.safeParse({
        url: SAMPLE_SOURCE_URLS.substack,
        sourceType: 'reading',
        sourceId: TEST_IDS.sourceId,
        collectionId: TEST_IDS.collectionId,
        isPinned: true,
      }).success
    ).toBe(true);

    expect(
      sourceSchema.safeParse({
        name: 'YouTube',
        domains: 'youtube.com,youtu.be',
        icon: 'Play',
        color: '#EF4444',
      }).success
    ).toBe(true);

    expect(
      sourceSchema.safeParse({
        name: '',
        color: 'invalid',
      }).success
    ).toBe(false);

    expect(
      createTaskSchema.safeParse({
        title: 'Build prototype',
        projectId: TEST_IDS.collectionId,
        linkId: TEST_IDS.linkId,
        linkIds: [TEST_IDS.linkId, TEST_IDS.collectionId],
        status: 'todo',
        priority: 'high',
        startDate: '2026-12-20T12:00:00.000Z',
        dueDate: '2026-12-25T12:00:00.000Z',
      }).success
    ).toBe(true);

    expect(
      createTaskSchema.safeParse({
        title: 'Reversed task dates',
        startDate: '2026-12-25T12:00:00.000Z',
        dueDate: '2026-12-20T12:00:00.000Z',
      }).success
    ).toBe(false);

    expect(
      projectSchema.safeParse({
        name: 'Launch Plan',
        color: '#6366F1',
        status: 'active',
        startDate: '2026-12-25T12:00:00.000Z',
        dueDate: '2026-12-20T12:00:00.000Z',
      }).success
    ).toBe(false);

    expect(
      createTaskSchema.safeParse({
        title: 'Invalid linkIds',
        linkIds: ['not-a-uuid'],
      }).success
    ).toBe(false);

    expect(
      createTaskSchema.safeParse({
        title: 'Standalone task without project',
        projectId: null,
      }).success
    ).toBe(true);

    expect(
      projectSchema.safeParse({
        name: 'Portfolio Redesign',
        color: '#6366F1',
        status: 'active',
      }).success
    ).toBe(true);

    expect(
      projectSchema.safeParse({
        name: '',
        color: '#6366F1',
      }).success
    ).toBe(false);
  });
});
