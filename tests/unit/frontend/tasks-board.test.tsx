import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { Collection, Task } from '@/types';

vi.mock('@/components/vault/vault-action-context', () => ({
  useVaultActions: () => ({
    openCreateTask: vi.fn(),
    openEditTask: vi.fn(),
    sources: [
      {
        id: 'src-ig',
        userId: 'u1',
        name: 'Instagram',
        sourceType: null,
        domains: 'instagram.com',
        icon: 'Camera',
        color: '#EC4899',
        linkCount: 1,
        createdAt: '2026-12-01T00:00:00.000Z',
        updatedAt: '2026-12-01T00:00:00.000Z',
      },
    ],
  }),
}));

vi.mock('@/hooks/api/use-vault', () => ({
  useTasksQuery: (initialTasks: Task[]) => ({ data: { success: true, data: initialTasks } }),
  useCollectionsQuery: (initialCollections: Collection[]) => ({
    data: { success: true, data: initialCollections },
  }),
  useTaskMutations: () => ({
    updateTask: vi.fn(),
    updateTaskStatus: vi.fn(),
    deleteTask: vi.fn(),
  }),
}));

import { TasksBoard } from '@/components/tasks/tasks-board';

const collections: Collection[] = [
  {
    id: 'col-1',
    userId: 'u1',
    name: 'Research',
    description: null,
    icon: 'Folder',
    color: '#6366F1',
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    itemCount: 1,
    sourceCounts: { video: 1, post: 0, reading: 0 },
  },
];

const tasks: Task[] = [
  {
    id: 't-1',
    userId: 'u1',
    linkId: 'link-1',
    linkTitle: 'IG Reel',
    linkUrl: 'https://www.instagram.com/reel/abc/',
    linkPlatform: 'instagram',
    linkSourceType: 'video',
    linkSourceId: 'src-ig',
    linkSourceName: 'Instagram',
    collectionId: 'col-1',
    collectionName: 'Research',
    collectionColor: '#6366F1',
    title: 'Todo High Task',
    description: null,
    status: 'todo',
    priority: 'high',
    dueDate: null,
    completedAt: null,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
  },
  {
    id: 't-2',
    userId: 'u1',
    linkId: null,
    linkTitle: null,
    linkUrl: null,
    linkPlatform: null,
    linkSourceType: null,
    linkSourceId: null,
    linkSourceName: null,
    collectionId: null,
    collectionName: null,
    collectionColor: null,
    title: 'In Progress Medium Task',
    description: null,
    status: 'in_progress',
    priority: 'medium',
    dueDate: null,
    completedAt: null,
    createdAt: '2026-12-02T00:00:00.000Z',
    updatedAt: '2026-12-02T00:00:00.000Z',
  },
  {
    id: 't-3',
    userId: 'u1',
    linkId: null,
    linkTitle: null,
    linkUrl: null,
    linkPlatform: null,
    linkSourceType: null,
    linkSourceId: null,
    linkSourceName: null,
    collectionId: null,
    collectionName: null,
    collectionColor: null,
    title: 'Done Low Task',
    description: null,
    status: 'done',
    priority: 'low',
    dueDate: null,
    completedAt: '2026-12-03T00:00:00.000Z',
    createdAt: '2026-12-03T00:00:00.000Z',
    updatedAt: '2026-12-03T00:00:00.000Z',
  },
];

describe('TasksBoard multi-select filters', () => {
  it('filters tasks by multiple selected statuses and priorities', () => {
    render(<TasksBoard initialTasks={tasks} collections={collections} />);

    fireEvent.click(screen.getByRole('button', { name: /filters/i }));
    const statusTrigger = screen.getByRole('combobox', { name: 'All statuses' });
    fireEvent.click(statusTrigger);
    fireEvent.click(screen.getByRole('option', { name: 'Todo' }));

    expect(screen.getByText('Todo High Task')).toBeInTheDocument();
    expect(screen.queryByText('In Progress Medium Task')).not.toBeInTheDocument();
    expect(screen.queryByText('Done Low Task')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('option', { name: 'In Progress' }));
    expect(screen.getByText('In Progress Medium Task')).toBeInTheDocument();
    expect(screen.queryByText('Done Low Task')).not.toBeInTheDocument();
    expect(statusTrigger).toHaveTextContent('2 selected');

    fireEvent.click(screen.getByRole('button', { name: /reset all/i }));
    expect(screen.getByText('Done Low Task')).toBeInTheDocument();
  });
});
