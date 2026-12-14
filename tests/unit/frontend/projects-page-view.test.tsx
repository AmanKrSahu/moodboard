import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { Project, Task } from '@/types';

const openCreateProjectMock = vi.fn();

vi.mock('@/components/vault/vault-action-context', () => ({
  useVaultActions: () => ({
    openCreateProject: openCreateProjectMock,
    openEditProject: vi.fn(),
    openCreateTask: vi.fn(),
    openEditTask: vi.fn(),
  }),
}));

vi.mock('@/hooks/api/use-vault', () => ({
  useProjectsQuery: (initialProjects: Project[]) => ({
    data: { success: true, data: initialProjects },
  }),
  useTasksQuery: (initialTasks: Task[]) => ({
    data: { success: true, data: initialTasks },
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

import { ProjectsPageView } from '@/components/projects/projects-page-view';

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
    taskCounts: { total: 0, todo: 0, in_progress: 0, done: 0, overdue: 0 },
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
    title: 'Ship hero section',
    description: null,
    status: 'todo',
    priority: 'high',
    dueDate: null,
    completedAt: null,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
  },
];

describe('ProjectsPageView', () => {
  it('renders projects management view and allows creating and inspecting projects', () => {
    render(<ProjectsPageView initialProjects={projects} initialTasks={tasks} />);

    expect(screen.getByText('Portfolio Redesign')).toBeInTheDocument();
    expect(screen.getByText('Miscellaneous')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /new project/i }));
    expect(openCreateProjectMock).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('heading', { name: 'Portfolio Redesign' }));
    expect(screen.getByText('Ship hero section')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /all projects/i })).toBeInTheDocument();
  });
});
