import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { Collection, Project, Task } from '@/types';

const openCreateProjectMock = vi.fn();
const openEditProjectMock = vi.fn();
const openCreateTaskMock = vi.fn();

vi.mock('@/components/vault/vault-action-context', () => ({
  useVaultActions: () => ({
    openCreateTask: openCreateTaskMock,
    openEditTask: vi.fn(),
    openCreateProject: openCreateProjectMock,
    openEditProject: openEditProjectMock,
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
  useProjectsQuery: (initialProjects: Project[] = []) => ({
    data: { success: true, data: initialProjects },
  }),
  useTaskMutations: () => ({
    updateTask: vi.fn(),
    updateTaskStatus: vi.fn(),
    deleteTask: vi.fn(),
  }),
  useProjectMutations: () => ({
    createProject: vi.fn(),
    updateProject: vi.fn(),
    updateProjectStatus: vi.fn(),
    deleteProject: vi.fn(),
  }),
}));

import { TasksBoard } from '@/components/tasks/tasks-board';

const projects: Project[] = [
  {
    id: 'proj-alpha',
    userId: 'u1',
    name: 'Portfolio Redesign',
    description: 'Revamp personal site',
    icon: 'Rocket',
    color: '#6366F1',
    status: 'active',
    isDefault: false,
    dueDate: null,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    taskCounts: { total: 1, todo: 1, in_progress: 0, done: 0, overdue: 0 },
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
    taskCounts: { total: 2, todo: 0, in_progress: 1, done: 1, overdue: 0 },
  },
];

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
    projectId: 'proj-alpha',
    projectName: 'Portfolio Redesign',
    projectColor: '#6366F1',
    projectIcon: 'Rocket',
    projectIsDefault: false,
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
    projectId: 'proj-misc',
    projectName: 'Miscellaneous',
    projectColor: '#64748B',
    projectIcon: 'Inbox',
    projectIsDefault: true,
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
    projectId: 'proj-misc',
    projectName: 'Miscellaneous',
    projectColor: '#64748B',
    projectIcon: 'Inbox',
    projectIsDefault: true,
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

  it('filters by project inline, displays project context strip, and keeps Kanban/List layout separate', () => {
    render(
      <TasksBoard initialTasks={tasks} collections={collections} initialProjects={projects} />
    );

    expect(screen.queryByRole('tab', { name: /project tracker/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Projects view' })).not.toBeInTheDocument();

    // Layout switcher only contains Kanban and List
    const listBtn = screen.getByRole('button', { name: 'List view' });
    const kanbanBtn = screen.getByRole('button', { name: 'Kanban view' });
    fireEvent.click(listBtn);
    expect(screen.getByRole('table')).toBeInTheDocument();
    fireEvent.click(kanbanBtn);
    expect(screen.queryByRole('table')).not.toBeInTheDocument();

    // Inline Project Select filters tasks and reveals the context strip
    const projectSelect = screen.getByRole('combobox', { name: 'Filter by project' });
    fireEvent.click(projectSelect);
    fireEvent.click(screen.getByRole('option', { name: 'Portfolio Redesign' }));

    expect(screen.getByText('Todo High Task')).toBeInTheDocument();
    expect(screen.queryByText('In Progress Medium Task')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /open project/i })).toHaveAttribute(
      'href',
      '/projects/proj-alpha'
    );

    // New Task pre-selects the active project
    fireEvent.click(screen.getByRole('button', { name: /new task/i }));
    expect(openCreateTaskMock).toHaveBeenCalledWith({ defaultProjectId: 'proj-alpha' });

    // Clear project filter returns all tasks
    fireEvent.click(screen.getByRole('button', { name: 'Clear project filter' }));
    expect(screen.getByText('In Progress Medium Task')).toBeInTheDocument();

    // Clicking a task's inline project label scopes to that project
    fireEvent.click(screen.getAllByRole('button', { name: 'Portfolio Redesign' })[0]);
    expect(screen.queryByText('In Progress Medium Task')).not.toBeInTheDocument();
  });
});
