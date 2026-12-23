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

  it('truncates long linked source titles without overlapping the status control', () => {
    const longLinkTitle =
      'Flynn Edwards on Instagram: "Comment FORGE and I will send you the link to start building today"';
    const tasksWithLongLink: Task[] = [
      {
        ...tasks[0],
        linkId: 'link-1',
        linkTitle: longLinkTitle,
        linkUrl: 'https://www.instagram.com/reel/abc/',
        linkPlatform: 'instagram',
        linkSourceType: 'video',
        linkSourceId: 'src-ig',
        linkSourceName: 'Instagram',
      },
    ];

    render(<ProjectsPageView initialProjects={projects} initialTasks={tasksWithLongLink} />);
    fireEvent.click(screen.getByRole('heading', { name: 'Portfolio Redesign' }));

    const link = screen.getByRole('link', { name: longLinkTitle });
    expect(link.className).toContain('max-w-full');
    expect(link.className).toContain('min-w-0');
    expect(link.className).toContain('overflow-hidden');
    expect(link.querySelector('svg')?.getAttribute('class')).toContain('shrink-0');
    expect(link.querySelector('span')?.className).toContain('truncate');
    expect(link.parentElement?.className).toContain('overflow-hidden');
  });

  it('displays start and target date ranges on projects and tasks', () => {
    const datedProjects: Project[] = [
      {
        ...projects[0],
        startDate: '2026-12-10T12:00:00.000Z',
        dueDate: '2026-12-28T12:00:00.000Z',
      },
    ];
    const datedTasks: Task[] = [
      {
        ...tasks[0],
        startDate: '2026-12-12T12:00:00.000Z',
        dueDate: '2026-12-20T12:00:00.000Z',
      },
    ];

    render(<ProjectsPageView initialProjects={datedProjects} initialTasks={datedTasks} />);
    expect(screen.getByText('Dec 10 – Dec 28')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('heading', { name: 'Portfolio Redesign' }));
    expect(screen.getByText('Dec 10 – Dec 28, 2026')).toBeInTheDocument();
    expect(screen.getByText('Dec 12 – Dec 20')).toBeInTheDocument();
  });

  it('automatically sorts projects by earliest target date and project tasks by priority then due date', () => {
    const unsortedProjects: Project[] = [
      { ...projects[1] },
      { ...projects[0], id: 'p-nodue', name: 'Undated Project', dueDate: null },
      { ...projects[0], id: 'p-late', name: 'Late Project', dueDate: '2027-06-01T12:00:00.000Z' },
      { ...projects[0], id: 'p-early', name: 'Early Project', dueDate: '2027-01-15T12:00:00.000Z' },
    ];

    const unsortedTasks: Task[] = [
      {
        ...tasks[0],
        id: 'tk-1',
        projectId: 'p-early',
        projectName: 'Early Project',
        title: 'Low Task',
        priority: 'low',
        dueDate: '2027-01-01T12:00:00.000Z',
      },
      {
        ...tasks[0],
        id: 'tk-2',
        projectId: 'p-early',
        projectName: 'Early Project',
        title: 'High No Due',
        priority: 'high',
        dueDate: null,
      },
      {
        ...tasks[0],
        id: 'tk-3',
        projectId: 'p-early',
        projectName: 'Early Project',
        title: 'High Soon',
        priority: 'high',
        dueDate: '2027-01-10T12:00:00.000Z',
      },
      {
        ...tasks[0],
        id: 'tk-4',
        projectId: 'p-early',
        projectName: 'Early Project',
        title: 'Medium Task',
        priority: 'medium',
        dueDate: '2027-01-05T12:00:00.000Z',
      },
    ];

    render(<ProjectsPageView initialProjects={unsortedProjects} initialTasks={unsortedTasks} />);

    const projectHeadings = screen.getAllByRole('heading', { level: 3 }).map(h => h.textContent);
    expect(projectHeadings).toEqual([
      'Early Project',
      'Late Project',
      'Undated Project',
      'Miscellaneous',
    ]);

    fireEvent.click(screen.getByRole('heading', { name: 'Early Project' }));
    const taskOrder = ['High Soon', 'High No Due', 'Medium Task', 'Low Task'].map(title =>
      screen.getByRole('button', { name: title })
    );
    expect(
      taskOrder[0].compareDocumentPosition(taskOrder[1]) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(
      taskOrder[1].compareDocumentPosition(taskOrder[2]) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(
      taskOrder[2].compareDocumentPosition(taskOrder[3]) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
  });
});
