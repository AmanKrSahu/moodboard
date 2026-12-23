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

  it('filters by multiple projects inside the Filters popover and keeps Kanban/List layout separate', () => {
    render(
      <TasksBoard initialTasks={tasks} collections={collections} initialProjects={projects} />
    );

    expect(screen.queryByRole('tab', { name: /project tracker/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Projects view' })).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Filter by project' })).not.toBeInTheDocument();

    // Layout switcher only contains Kanban and List
    const listBtn = screen.getByRole('button', { name: 'List view' });
    const kanbanBtn = screen.getByRole('button', { name: 'Kanban view' });
    fireEvent.click(listBtn);
    expect(screen.getByRole('table')).toBeInTheDocument();
    fireEvent.click(kanbanBtn);
    expect(screen.queryByRole('table')).not.toBeInTheDocument();

    // Project multi-select lives inside the Filters popover
    const filtersButton = screen.getByRole('button', { name: /^filters$/i });
    fireEvent.click(filtersButton);
    const projectTrigger = screen.getByRole('combobox', { name: 'All projects' });
    fireEvent.click(projectTrigger);
    fireEvent.click(screen.getByRole('option', { name: 'Portfolio Redesign' }));

    expect(screen.getByText('Todo High Task')).toBeInTheDocument();
    expect(screen.queryByText('In Progress Medium Task')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /open project/i })).toHaveAttribute(
      'href',
      '/projects/proj-alpha'
    );

    // Selecting a second project combines results and hides the single-project context strip
    fireEvent.click(screen.getByRole('option', { name: 'Miscellaneous' }));
    expect(projectTrigger).toHaveTextContent('2 selected');
    expect(screen.getByText('Todo High Task')).toBeInTheDocument();
    expect(screen.getByText('In Progress Medium Task')).toBeInTheDocument();
    expect(screen.getByText('Done Low Task')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /open project/i })).not.toBeInTheDocument();
    expect(filtersButton).toHaveTextContent('2');

    // Deselecting returns to single-project view and New Task pre-selects that project
    fireEvent.click(screen.getByRole('option', { name: 'Miscellaneous' }));
    expect(screen.getByRole('link', { name: /open project/i })).toHaveAttribute(
      'href',
      '/projects/proj-alpha'
    );
    fireEvent.click(screen.getByRole('button', { name: /new task/i }));
    expect(openCreateTaskMock).toHaveBeenCalledWith({ defaultProjectId: 'proj-alpha' });

    // Clear project filter returns all tasks
    fireEvent.click(screen.getByRole('button', { name: 'Clear project filter' }));
    expect(screen.getByText('In Progress Medium Task')).toBeInTheDocument();

    // Clicking a task's inline project label scopes to that single project
    fireEvent.click(screen.getAllByRole('button', { name: 'Portfolio Redesign' })[0]);
    expect(screen.queryByText('In Progress Medium Task')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /open project/i })).toHaveAttribute(
      'href',
      '/projects/proj-alpha'
    );
  });

  it('truncates long linked titles without overflowing mobile and desktop list views', () => {
    const longLinkTitle =
      'Flynn Edwards on Instagram: "Comment FORGE and I will send you the full guide right now"';
    const longLinkTasks: Task[] = [
      {
        ...tasks[0],
        linkTitle: longLinkTitle,
      },
    ];

    render(<TasksBoard initialTasks={longLinkTasks} collections={collections} />);
    fireEvent.click(screen.getByRole('button', { name: 'List view' }));

    const links = screen.getAllByRole('link', { name: longLinkTitle });
    expect(links.length).toBeGreaterThanOrEqual(2);
    for (const link of links) {
      expect(link.className).toContain('min-w-0');
      expect(link.className).toContain('w-full');
      expect(link.querySelector('svg')?.getAttribute('class')).toContain('shrink-0');
      expect(link.querySelector('span')?.className).toContain('truncate');
    }
  });

  it('displays +N badge and searches across multiple linked sources on a task', () => {
    const multiLinkTasks: Task[] = [
      {
        ...tasks[0],
        links: [
          {
            id: 'link-1',
            title: 'IG Reel',
            url: 'https://www.instagram.com/reel/abc/',
            platform: 'instagram',
            sourceType: 'video',
            sourceId: 'src-ig',
            sourceName: 'Instagram',
            collectionId: 'col-1',
            collectionName: 'Research',
            collectionColor: '#6366F1',
          },
          {
            id: 'link-2',
            title: 'Second Reference Doc',
            url: 'https://example.com/doc',
            platform: 'web',
            sourceType: 'reading',
            sourceId: null,
            sourceName: 'Web',
            collectionId: 'col-1',
            collectionName: 'Research',
            collectionColor: '#6366F1',
          },
        ],
      },
    ];

    render(<TasksBoard initialTasks={multiLinkTasks} collections={collections} />);
    expect(screen.getByText('+1')).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText(/search tasks/i), {
      target: { value: 'Second Reference' },
    });
    expect(screen.getByText('Todo High Task')).toBeInTheDocument();
  });

  it('displays +N badge and filters across multiple assigned projects on a task', () => {
    const multiProjectTasks: Task[] = [
      {
        ...tasks[0],
        projects: [
          {
            id: 'proj-alpha',
            name: 'Portfolio Redesign',
            color: '#6366F1',
            icon: 'Rocket',
            isDefault: false,
          },
          {
            id: 'proj-misc',
            name: 'Miscellaneous',
            color: '#64748B',
            icon: 'Inbox',
            isDefault: true,
          },
        ],
      },
    ];

    render(
      <TasksBoard
        initialTasks={multiProjectTasks}
        collections={collections}
        initialProjects={projects}
      />
    );
    expect(screen.getByText('+1')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^filters$/i }));
    fireEvent.click(screen.getByRole('combobox', { name: 'All projects' }));
    fireEvent.click(screen.getByRole('option', { name: 'Miscellaneous' }));

    expect(screen.getByText('Todo High Task')).toBeInTheDocument();
  });

  it('automatically sorts tasks by priority then earliest due date', () => {
    const unsortedTasks: Task[] = [
      {
        ...tasks[2],
        id: 't-low',
        title: 'Low Soon',
        priority: 'low',
        dueDate: '2026-12-20T12:00:00.000Z',
      },
      { ...tasks[1], id: 't-med-nodue', title: 'Medium No Due', priority: 'medium', dueDate: null },
      {
        ...tasks[1],
        id: 't-med-late',
        title: 'Medium Late',
        priority: 'medium',
        dueDate: '2026-12-30T12:00:00.000Z',
      },
      {
        ...tasks[0],
        id: 't-high-late',
        title: 'High Late',
        priority: 'high',
        dueDate: '2026-12-28T12:00:00.000Z',
      },
      {
        ...tasks[0],
        id: 't-high-early',
        title: 'High Early',
        priority: 'high',
        dueDate: '2026-12-15T12:00:00.000Z',
      },
      {
        ...tasks[1],
        id: 't-med-early',
        title: 'Medium Early',
        priority: 'medium',
        dueDate: '2026-12-22T12:00:00.000Z',
      },
    ];

    render(
      <TasksBoard
        initialTasks={unsortedTasks}
        collections={collections}
        initialProjects={projects}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: 'List view' }));

    const rows = screen.getAllByRole('row').slice(1);
    const orderedTitles = rows.map(row => row.querySelector('td button')?.textContent);
    expect(orderedTitles).toEqual([
      'High Early',
      'High Late',
      'Medium Early',
      'Medium Late',
      'Medium No Due',
      'Low Soon',
    ]);
  });

  it('promotes open tasks without a due date whose start date has passed, sorted by priority', () => {
    const yesterday = new Date(Date.now() - 86_400_000).toISOString();
    const nextMonth = new Date(Date.now() + 30 * 86_400_000).toISOString();

    const mixedTasks: Task[] = [
      {
        ...tasks[0],
        id: 't-high-due',
        title: 'High With Due',
        status: 'todo',
        priority: 'high',
        startDate: yesterday,
        dueDate: nextMonth,
      },
      {
        ...tasks[0],
        id: 't-started-low',
        title: 'Started Low No Due',
        status: 'todo',
        priority: 'low',
        startDate: yesterday,
        dueDate: null,
      },
      {
        ...tasks[0],
        id: 't-started-high',
        title: 'Started High No Due',
        status: 'in_progress',
        priority: 'high',
        startDate: yesterday,
        dueDate: null,
      },
      {
        ...tasks[0],
        id: 't-future-high',
        title: 'Future Start High No Due',
        status: 'todo',
        priority: 'high',
        startDate: nextMonth,
        dueDate: null,
      },
      {
        ...tasks[0],
        id: 't-done-started',
        title: 'Done Started No Due',
        status: 'done',
        priority: 'high',
        startDate: yesterday,
        dueDate: null,
      },
    ];

    render(
      <TasksBoard initialTasks={mixedTasks} collections={collections} initialProjects={projects} />
    );
    fireEvent.click(screen.getByRole('button', { name: 'List view' }));

    const rows = screen.getAllByRole('row').slice(1);
    const orderedTitles = rows.map(row => row.querySelector('td button')?.textContent);
    expect(orderedTitles).toEqual([
      'Started High No Due',
      'Started Low No Due',
      'High With Due',
      'Future Start High No Due',
      'Done Started No Due',
    ]);
  });

  it('shows Not Started and At Risk columns and disables manual transitions to them', () => {
    render(
      <TasksBoard initialTasks={tasks} collections={collections} initialProjects={projects} />
    );

    expect(screen.getByRole('heading', { name: 'Not Started' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'At Risk' })).toBeInTheDocument();

    // Open mobile/desktop list view and open the status Select for Todo High Task
    fireEvent.click(screen.getByRole('button', { name: 'List view' }));
    fireEvent.click(screen.getAllByRole('combobox')[0]);

    const notStartedOption = screen.getByRole('option', { name: /not started/i });
    const atRiskOption = screen.getByRole('option', { name: /at risk/i });
    expect(notStartedOption).toHaveAttribute('data-disabled');
    expect(atRiskOption).toHaveAttribute('data-disabled');
  });

  it('caps items per status on overview and shows all items in fixedStatus mode', () => {
    const manyTodos: Task[] = Array.from({ length: 6 }, (_, i) => ({
      ...tasks[0],
      id: `todo-${i + 1}`,
      title: `Todo Item ${i + 1}`,
      status: 'todo',
      priority: 'medium',
      dueDate: `2026-12-${String(20 + i).padStart(2, '0')}T12:00:00.000Z`,
    }));

    const { unmount } = render(
      <TasksBoard initialTasks={manyTodos} collections={collections} initialProjects={projects} />
    );

    // Kanban caps at 4 and links to /tasks/status/todo
    expect(screen.getByText('Todo Item 1')).toBeInTheDocument();
    expect(screen.getByText('Todo Item 4')).toBeInTheDocument();
    expect(screen.queryByText('Todo Item 5')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /view all 6 todo/i })).toHaveAttribute(
      'href',
      '/tasks/status/todo'
    );

    // List view also caps at 4 per status and links to /tasks/status/todo
    fireEvent.click(screen.getByRole('button', { name: 'List view' }));
    expect(screen.getAllByRole('row').slice(1)).toHaveLength(4);
    expect(screen.getByRole('link', { name: /todo \(\+2\)/i })).toHaveAttribute(
      'href',
      '/tasks/status/todo'
    );

    unmount();

    // Dedicated status page shows all 6 items without capping and hides Status filter
    render(
      <TasksBoard
        initialTasks={manyTodos}
        collections={collections}
        initialProjects={projects}
        fixedStatus="todo"
      />
    );
    expect(screen.getAllByRole('row').slice(1)).toHaveLength(6);
    fireEvent.click(screen.getByRole('button', { name: /^filters$/i }));
    expect(screen.queryByRole('combobox', { name: 'All statuses' })).not.toBeInTheDocument();
  });
});
