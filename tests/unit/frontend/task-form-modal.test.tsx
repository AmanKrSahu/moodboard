import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { Project } from '@/types';

const createTaskMock = vi.fn();
const updateTaskMock = vi.fn();
const openCreateProjectAndSelectMock = vi.fn();
const openQuickCaptureAndSelectMock = vi.fn();

vi.mock('@/hooks/api/use-vault', () => ({
  useTaskMutations: () => ({
    createTask: (...args: unknown[]) => createTaskMock(...args),
    updateTask: (...args: unknown[]) => updateTaskMock(...args),
  }),
}));

vi.mock('@/components/vault/vault-action-context', () => ({
  useOptionalVaultActions: () => ({
    openQuickCaptureAndSelect: (cb: (id?: string) => void) => openQuickCaptureAndSelectMock(cb),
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

    const projectTrigger = screen.getByRole('combobox', { name: 'Projects' });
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
          projectIds: ['proj-misc'],
        })
      );
    });
  });

  it('allows selecting multiple projects and creating a new project inline', async () => {
    openCreateProjectAndSelectMock.mockImplementation((cb: (id?: string) => void) => {
      cb('proj-alpha');
    });

    render(<TaskFormModal open onOpenChange={vi.fn()} links={[]} projects={projects} />);

    const projectTrigger = screen.getByRole('combobox', { name: 'Projects' });
    fireEvent.click(projectTrigger);
    fireEvent.click(screen.getByRole('button', { name: 'New project' }));

    expect(openCreateProjectAndSelectMock).toHaveBeenCalledTimes(1);
    expect(projectTrigger).toHaveTextContent('2 selected');

    fireEvent.change(screen.getByLabelText(/title/i), {
      target: { value: 'Cross-project milestone' },
    });
    fireEvent.click(screen.getByRole('button', { name: /create task/i }));

    await waitFor(() => {
      expect(createTaskMock).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Cross-project milestone',
          projectId: 'proj-misc',
          projectIds: ['proj-misc', 'proj-alpha'],
        })
      );
    });
  });

  it('allows selecting multiple source links and appends newly created links', async () => {
    const links = [
      {
        id: 'link-1',
        title: 'Design System Article',
        url: 'https://example.com/design-system',
        platform: 'web' as const,
        sourceType: 'reading' as const,
        collectionName: 'Design',
      },
      {
        id: 'link-2',
        title: 'Motion Reel',
        url: 'https://www.instagram.com/reel/xyz/',
        platform: 'instagram' as const,
        sourceType: 'video' as const,
        collectionName: 'Video',
      },
      {
        id: 'link-3',
        title: 'New Captured Link',
        url: 'https://example.com/new',
        platform: 'web' as const,
        sourceType: 'reading' as const,
        collectionName: 'Design',
      },
    ];

    openQuickCaptureAndSelectMock.mockImplementation((cb: (id?: string) => void) => {
      cb('link-3');
    });

    render(<TaskFormModal open onOpenChange={vi.fn()} links={links} projects={projects} />);

    fireEvent.change(screen.getByLabelText(/title/i), {
      target: { value: 'Compare references' },
    });

    expect(screen.getByLabelText('Start date')).toBeInTheDocument();
    expect(screen.getByLabelText('Due date')).toBeInTheDocument();

    const projectsTrigger = screen.getByRole('combobox', { name: 'Projects' });
    fireEvent.click(projectsTrigger);
    fireEvent.click(screen.getByRole('option', { name: 'Portfolio Redesign' }));
    expect(projectsTrigger).toHaveTextContent('2 selected');
    expect(projectsTrigger.querySelectorAll('span[aria-hidden="true"] > span')).toHaveLength(2);

    const linksTrigger = screen.getByRole('combobox', { name: 'Source links' });
    fireEvent.click(linksTrigger);
    fireEvent.click(screen.getByRole('option', { name: 'Design System Article' }));
    fireEvent.click(screen.getByRole('option', { name: 'Motion Reel' }));
    expect(linksTrigger).toHaveTextContent('2 selected');
    expect(linksTrigger.querySelectorAll('span[aria-hidden="true"] > span')).toHaveLength(2);

    fireEvent.click(screen.getByRole('button', { name: 'New link' }));
    expect(openQuickCaptureAndSelectMock).toHaveBeenCalledTimes(1);
    expect(linksTrigger).toHaveTextContent('3 selected');

    fireEvent.click(screen.getByRole('button', { name: /create task/i }));

    await waitFor(() => {
      expect(createTaskMock).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Compare references',
          linkId: 'link-1',
          linkIds: ['link-1', 'link-2', 'link-3'],
        })
      );
    });
  });
});
