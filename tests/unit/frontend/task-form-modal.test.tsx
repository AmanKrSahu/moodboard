import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { Project } from '@/types';

const createTaskMock = vi.fn();
const updateTaskMock = vi.fn();
const openCreateProjectAndSelectMock = vi.fn();

vi.mock('@/hooks/api/use-vault', () => ({
  useTaskMutations: () => ({
    createTask: (...args: unknown[]) => createTaskMock(...args),
    updateTask: (...args: unknown[]) => updateTaskMock(...args),
  }),
}));

vi.mock('@/components/vault/vault-action-context', () => ({
  useOptionalVaultActions: () => ({
    openQuickCaptureAndSelect: vi.fn(),
    openCreateProjectAndSelect: (cb: (id?: string) => void) => openCreateProjectAndSelectMock(cb),
  }),
}));

import { TaskFormModal } from '@/components/tasks/task-form-modal';

const projects: Project[] = [
  {
    id: 'proj-alpha',
    userId: 'u1',
    name: 'Portfolio Redesign',
    description: null,
    icon: 'Rocket',
    color: '#6366F1',
    status: 'active',
    isDefault: false,
    dueDate: null,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    taskCounts: { total: 0, todo: 0, in_progress: 0, done: 0, overdue: 0 },
  },
  {
    id: 'proj-misc',
    userId: 'u1',
    name: 'Miscellaneous',
    description: 'Default project for general and unassigned tasks.',
    icon: 'Inbox',
    color: '#64748B',
    status: 'active',
    isDefault: true,
    dueDate: null,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    taskCounts: { total: 0, todo: 0, in_progress: 0, done: 0, overdue: 0 },
  },
];

describe('TaskFormModal project selection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    createTaskMock.mockResolvedValue({ success: true, data: { id: 'task-new' } });
  });

  it('defaults new tasks to the built-in Miscellaneous project when none is specified', async () => {
    render(<TaskFormModal open onOpenChange={vi.fn()} links={[]} projects={projects} />);

    const projectTrigger = screen.getByRole('combobox', { name: 'Project' });
    expect(projectTrigger).toHaveTextContent('Miscellaneous');

    fireEvent.change(screen.getByLabelText(/title/i), {
      target: { value: 'Review design specs' },
    });
    fireEvent.click(screen.getByRole('button', { name: /create task/i }));

    await waitFor(() => {
      expect(createTaskMock).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Review design specs',
          projectId: 'proj-misc',
        })
      );
    });
  });

  it('offers New project in the Project dropdown and selects the newly created project', () => {
    openCreateProjectAndSelectMock.mockImplementation((cb: (id?: string) => void) => {
      cb('proj-alpha');
    });

    render(<TaskFormModal open onOpenChange={vi.fn()} links={[]} projects={projects} />);

    const projectTrigger = screen.getByRole('combobox', { name: 'Project' });
    fireEvent.click(projectTrigger);
    fireEvent.click(screen.getByRole('option', { name: 'New project' }));

    expect(openCreateProjectAndSelectMock).toHaveBeenCalledTimes(1);
    expect(projectTrigger).toHaveTextContent('Portfolio Redesign');
  });
});
