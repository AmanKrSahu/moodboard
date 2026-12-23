import { describe, expect, it } from 'vitest';
import {
  resolveEffectiveProjectStatus,
  resolveEffectiveTaskStatus,
  validateProjectStatusChange,
  validateTaskStatusChange,
} from '@/lib/utils/status';

const NOW = new Date('2026-12-23T12:00:00.000Z');
const YESTERDAY = '2026-12-22T12:00:00.000Z';
const TODAY = '2026-12-23T12:00:00.000Z';
const TOMORROW = '2026-12-24T12:00:00.000Z';

describe('Auto-managed Task & Project statuses (Not Started & At Risk)', () => {
  it('transitions overdue non-done tasks to at_risk and leaves done tasks done', () => {
    expect(
      resolveEffectiveTaskStatus({
        status: 'todo',
        startDate: '2026-12-01T12:00:00.000Z',
        dueDate: YESTERDAY,
        now: NOW,
      })
    ).toBe('at_risk');

    expect(
      resolveEffectiveTaskStatus({
        status: 'in_progress',
        startDate: '2026-12-01T12:00:00.000Z',
        dueDate: YESTERDAY,
        now: NOW,
      })
    ).toBe('at_risk');

    expect(
      resolveEffectiveTaskStatus({
        status: 'done',
        startDate: '2026-12-01T12:00:00.000Z',
        dueDate: YESTERDAY,
        now: NOW,
      })
    ).toBe('done');
  });

  it('never transitions tasks without an end date into at_risk', () => {
    expect(
      resolveEffectiveTaskStatus({
        status: 'todo',
        startDate: '2026-01-01T12:00:00.000Z',
        dueDate: null,
        now: NOW,
      })
    ).toBe('todo');

    expect(
      resolveEffectiveTaskStatus({
        status: 'in_progress',
        startDate: '2026-01-01T12:00:00.000Z',
        dueDate: null,
        now: NOW,
      })
    ).toBe('in_progress');
  });

  it('transitions tasks with a future start date to not_started', () => {
    expect(
      resolveEffectiveTaskStatus({
        status: 'todo',
        startDate: TOMORROW,
        dueDate: null,
        now: NOW,
      })
    ).toBe('not_started');

    expect(
      resolveEffectiveTaskStatus({
        status: 'in_progress',
        startDate: TOMORROW,
        dueDate: '2026-12-30T12:00:00.000Z',
        now: NOW,
      })
    ).toBe('not_started');

    // Once start date is today, task is eligible for manual status
    expect(
      resolveEffectiveTaskStatus({
        status: 'not_started',
        startDate: TODAY,
        dueDate: null,
        now: NOW,
      })
    ).toBe('todo');
  });

  it('blocks manual selection of at_risk and not_started', () => {
    expect(
      validateTaskStatusChange({
        requestedStatus: 'at_risk',
        existingStatus: 'todo',
        startDate: YESTERDAY,
        dueDate: TOMORROW,
        now: NOW,
      }).ok
    ).toBe(false);

    expect(
      validateTaskStatusChange({
        requestedStatus: 'not_started',
        existingStatus: 'todo',
        startDate: YESTERDAY,
        dueDate: TOMORROW,
        now: NOW,
      }).ok
    ).toBe(false);

    expect(
      validateProjectStatusChange({
        requestedStatus: 'at_risk',
        existingStatus: 'active',
        startDate: YESTERDAY,
        dueDate: TOMORROW,
        now: NOW,
      }).ok
    ).toBe(false);
  });

  it('requires extending/clearing end date to leave at_risk (except marking done/completed)', () => {
    const stillOverdue = validateTaskStatusChange({
      requestedStatus: 'in_progress',
      existingStatus: 'at_risk',
      startDate: '2026-12-01T12:00:00.000Z',
      dueDate: YESTERDAY,
      now: NOW,
    });
    expect(stillOverdue.ok).toBe(false);

    const extended = validateTaskStatusChange({
      requestedStatus: 'in_progress',
      existingStatus: 'at_risk',
      startDate: '2026-12-01T12:00:00.000Z',
      dueDate: TOMORROW,
      now: NOW,
    });
    expect(extended).toEqual({ ok: true, status: 'in_progress' });

    const autoRecovered = validateTaskStatusChange({
      requestedStatus: 'at_risk',
      existingStatus: 'at_risk',
      startDate: '2026-12-01T12:00:00.000Z',
      dueDate: TOMORROW,
      now: NOW,
    });
    expect(autoRecovered).toEqual({ ok: true, status: 'todo' });

    const clearedDueDate = validateTaskStatusChange({
      requestedStatus: 'at_risk',
      existingStatus: 'at_risk',
      startDate: '2026-12-01T12:00:00.000Z',
      dueDate: null,
      now: NOW,
    });
    expect(clearedDueDate).toEqual({ ok: true, status: 'todo' });

    const completedOverdue = validateTaskStatusChange({
      requestedStatus: 'done',
      existingStatus: 'at_risk',
      startDate: '2026-12-01T12:00:00.000Z',
      dueDate: YESTERDAY,
      now: NOW,
    });
    expect(completedOverdue).toEqual({ ok: true, status: 'done' });
  });

  it('requires moving start date to today or earlier to leave not_started (except completing)', () => {
    const stillFuture = validateTaskStatusChange({
      requestedStatus: 'todo',
      existingStatus: 'not_started',
      startDate: TOMORROW,
      dueDate: null,
      now: NOW,
    });
    expect(stillFuture.ok).toBe(false);

    const movedToToday = validateTaskStatusChange({
      requestedStatus: 'in_progress',
      existingStatus: 'not_started',
      startDate: TODAY,
      dueDate: null,
      now: NOW,
    });
    expect(movedToToday).toEqual({ ok: true, status: 'in_progress' });
  });

  it('handles project status rules and exempts built-in Miscellaneous and completed projects', () => {
    expect(
      resolveEffectiveProjectStatus({
        status: 'active',
        startDate: '2026-12-01T12:00:00.000Z',
        dueDate: YESTERDAY,
        isDefault: false,
        now: NOW,
      })
    ).toBe('at_risk');

    expect(
      resolveEffectiveProjectStatus({
        status: 'active',
        startDate: TOMORROW,
        dueDate: null,
        isDefault: false,
        now: NOW,
      })
    ).toBe('not_started');

    expect(
      resolveEffectiveProjectStatus({
        status: 'active',
        startDate: '2026-12-01T12:00:00.000Z',
        dueDate: YESTERDAY,
        isDefault: true,
        now: NOW,
      })
    ).toBe('active');

    expect(
      resolveEffectiveProjectStatus({
        status: 'completed',
        startDate: '2026-12-01T12:00:00.000Z',
        dueDate: YESTERDAY,
        isDefault: false,
        now: NOW,
      })
    ).toBe('completed');
  });
});
