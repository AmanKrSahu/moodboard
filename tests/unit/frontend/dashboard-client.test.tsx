import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import type { DashboardData, Project, SavedLink, Task } from '@/types';

const longTitle =
  'Dylan Vaughn on Instagram: "S.I about to give us 11D, even though we’re only wired for 3D."';

const mockLink: SavedLink = {
  id: 'link-1',
  userId: 'u1',
  collectionId: 'col-1',
  collectionName: 'Scientific Theory',
  collectionColor: '#F59E0B',
  collectionIcon: 'Lightbulb',
  collections: [
    {
      id: 'col-1',
      name: 'Scientific Theory',
      color: '#F59E0B',
      icon: 'Lightbulb',
    },
  ],
  sourceId: 'src-ig',
  sourceName: 'Instagram',
  sourceIcon: 'Camera',
  sourceColor: '#EC4899',
  url: 'https://www.instagram.com/reel/example',
  sourceType: 'video',
  platform: 'instagram',
  title: longTitle,
  description: null,
  thumbnailUrl: null,
  notes: null,
  isFavorite: false,
  isPinned: false,
  tags: [],
  tasks: [],
  createdAt: '2026-12-07T00:00:00.000Z',
  updatedAt: '2026-12-07T00:00:00.000Z',
};

const mockProject: Project = {
  id: 'proj-1',
  userId: 'u1',
  name: 'Q4 Knowledge Sprint',
  description: 'Organize research notes and deliverables',
  icon: 'Rocket',
  color: '#0EA5E9',
  status: 'active',
  isDefault: false,
  dueDate: '2026-12-20T00:00:00.000Z',
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-07T00:00:00.000Z',
  taskCounts: {
    total: 4,
    todo: 1,
    in_progress: 1,
    done: 2,
    overdue: 1,
  },
};

const mockDefaultProject: Project = {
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
  taskCounts: {
    total: 0,
    todo: 0,
    in_progress: 0,
    done: 0,
    overdue: 0,
  },
};

const mockTask: Task = {
  id: 'task-1',
  userId: 'u1',
  projectId: 'proj-1',
  projectName: 'Q4 Knowledge Sprint',
  projectColor: '#0EA5E9',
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
  title: 'Summarize key takeaways',
  description: null,
  status: 'in_progress',
  priority: 'high',
  dueDate: null,
  completedAt: null,
  createdAt: '2026-12-07T00:00:00.000Z',
  updatedAt: '2026-12-07T00:00:00.000Z',
};

const mockDashboardData: DashboardData = {
  stats: {
    totalLinks: 1,
    favoriteLinks: 0,
    pinnedLinks: 0,
    unannotatedLinks: 1,
    totalCollections: 1,
    totalProjects: 2,
    activeProjects: 2,
    onHoldProjects: 0,
    completedProjects: 0,
    pendingTasks: 1,
    completedTasks: 2,
    overdueTasks: 1,
    dueSoonTasks: 0,
  },
  categoryCounts: { video: 1, post: 0, reading: 0 },
  topSources: [
    {
      id: 'src-ig',
      name: 'Instagram',
      icon: 'Camera',
      color: '#EC4899',
      count: 1,
    },
  ],
  collections: [
    {
      id: 'col-1',
      userId: 'u1',
      name: 'Scientific Theory',
      description: null,
      icon: 'Lightbulb',
      color: '#F59E0B',
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z',
      itemCount: 1,
      sourceCounts: { video: 1, post: 0, reading: 0 },
    },
  ],
  projects: [mockDefaultProject, mockProject],
  recentlySavedLinks: [mockLink],
  actionTasks: [mockTask],
};

const mockOpenQuickCapture = vi.fn();
const mockOpenCreateCollection = vi.fn();
const mockOpenCreateProject = vi.fn();
const mockOpenCreateTask = vi.fn();
const mockOpenEditTask = vi.fn();

vi.mock('@/components/vault/vault-action-context', () => ({
  useVaultActions: () => ({
    openQuickCapture: mockOpenQuickCapture,
    openCreateCollection: mockOpenCreateCollection,
    openCreateProject: mockOpenCreateProject,
    openCreateTask: mockOpenCreateTask,
    openEditTask: mockOpenEditTask,
  }),
}));

vi.mock('@/hooks/api/use-vault', () => ({
  useDashboardQuery: (initialData: DashboardData) => ({
    data: { success: true, data: initialData },
  }),
  useLinksQuery: (initialLinks: SavedLink[]) => ({ data: { success: true, data: initialLinks } }),
  useTasksQuery: (initialTasks: Task[]) => ({ data: { success: true, data: initialTasks } }),
  useTaskMutations: () => ({ updateTaskStatus: vi.fn() }),
}));

import { DashboardClient } from '@/components/dashboard/dashboard-client';

describe('DashboardClient', () => {
  it('constrains all 4 dashboard cards and grids with grid-cols-1, lg:grid-cols-2, and min-w-0', () => {
    render(
      <DashboardClient data={mockDashboardData} allLinks={[mockLink]} allTasks={[mockTask]} />
    );

    const recentHeading = screen.getByRole('heading', { name: 'Recent Links' });
    const recentCard = recentHeading.closest('.rounded-xl');
    const actionHeading = screen.getByRole('heading', { name: 'Action Queue' });
    const actionCard = actionHeading.closest('.rounded-xl');
    const projectsHeading = screen.getByRole('heading', { name: 'Projects' });
    const projectsCard = projectsHeading.closest('.rounded-xl');
    const libraryHeading = screen.getByRole('heading', { name: 'Collections & Sources' });
    const libraryCard = libraryHeading.closest('.rounded-xl');

    expect(recentCard?.className).toContain('min-w-0');
    expect(actionCard?.className).toContain('min-w-0');
    expect(projectsCard?.className).toContain('min-w-0');
    expect(libraryCard?.className).toContain('min-w-0');

    expect(recentCard?.parentElement?.className).toContain('grid-cols-1');
    expect(recentCard?.parentElement?.className).toContain('lg:grid-cols-2');
    expect(projectsCard?.parentElement?.className).toContain('grid-cols-1');
    expect(projectsCard?.parentElement?.className).toContain('lg:grid-cols-2');

    const linkTitle = screen.getByRole('link', { name: longTitle });
    expect(linkTitle.className).toContain('truncate');
    expect(linkTitle.parentElement?.className).toContain('min-w-0');
    expect(linkTitle.parentElement?.className).toContain('flex-1');
  });

  it('displays project progress chart and task status chart with real links', () => {
    const chartTasks: Task[] = [
      mockTask,
      { ...mockTask, id: 'task-2', status: 'at_risk', priority: 'high' },
      { ...mockTask, id: 'task-3', status: 'done', priority: 'low' },
      { ...mockTask, id: 'task-4', status: 'done', priority: 'medium' },
    ];

    render(
      <DashboardClient data={mockDashboardData} allLinks={[mockLink]} allTasks={chartTasks} />
    );

    expect(screen.getByRole('link', { name: /projects\s*2\s*2 active/i })).toHaveAttribute(
      'href',
      '/projects'
    );

    const projectsCard = screen
      .getByRole('heading', { name: 'Projects' })
      .closest('.rounded-xl') as HTMLElement;
    expect(within(projectsCard).getByText('50%', { selector: 'p' })).toBeInTheDocument();
    expect(within(projectsCard).getByText('2/4 tasks')).toBeInTheDocument();
    expect(within(projectsCard).getByText('Overdue tasks')).toBeInTheDocument();
    const projectBarLink = within(projectsCard).getByRole('link', {
      name: /Q4 Knowledge Sprint: 2\/4 tasks \(50%\) · 1 overdue/i,
    });
    expect(projectBarLink).toHaveAttribute('href', '/projects/proj-1');

    // Action Queue renders status distribution bars linking to status pages
    const actionCard = screen
      .getByRole('heading', { name: 'Action Queue' })
      .closest('.rounded-xl') as HTMLElement;
    expect(within(actionCard).getByText('Open tasks')).toBeInTheDocument();
    expect(within(actionCard).getByText('Completed')).toBeInTheDocument();
    expect(within(actionCard).getByText('At risk')).toBeInTheDocument();

    expect(
      within(actionCard).getByRole('link', { name: /In Progress: 1 task \(25%\)/i })
    ).toHaveAttribute('href', '/tasks/status/in_progress');
    expect(
      within(actionCard).getByRole('link', { name: /At Risk: 1 task \(25%\)/i })
    ).toHaveAttribute('href', '/tasks/status/at_risk');
    expect(
      within(actionCard).getByRole('link', { name: /Done: 2 tasks \(50%\)/i })
    ).toHaveAttribute('href', '/tasks/status/done');
  });

  it('switches cleanly between Collections and Top Sources inside Collections & Sources', () => {
    render(
      <DashboardClient data={mockDashboardData} allLinks={[mockLink]} allTasks={[mockTask]} />
    );

    expect(screen.getByRole('link', { name: /Scientific Theory/i })).toHaveAttribute(
      'href',
      '/collections/col-1'
    );

    const sourcesTab = screen.getByRole('tab', { name: 'Top Sources' });
    fireEvent.mouseDown(sourcesTab, { button: 0 });
    fireEvent.click(sourcesTab);

    expect(screen.getByText('1 total')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /instagram\s*100%\s*1/i })).toHaveAttribute(
      'href',
      '/library?source=src-ig'
    );
  });

  it('includes matching projects in global search results', () => {
    render(
      <DashboardClient data={mockDashboardData} allLinks={[mockLink]} allTasks={[mockTask]} />
    );

    const searchInput = screen.getByPlaceholderText('Search links, projects, and tasks...');
    fireEvent.change(searchInput, { target: { value: 'Sprint' } });

    expect(
      screen.getByText(/Search results \(0 links, 1 projects, 1 tasks\)/i)
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Matching Projects' })).toBeInTheDocument();
  });

  it('consolidates header actions into a split Add Link button with a create menu', () => {
    mockOpenQuickCapture.mockClear();
    mockOpenCreateCollection.mockClear();
    mockOpenCreateProject.mockClear();
    mockOpenCreateTask.mockClear();

    render(
      <DashboardClient data={mockDashboardData} allLinks={[mockLink]} allTasks={[mockTask]} />
    );

    const addLinkButton = screen.getByRole('button', { name: 'Add Link' });
    fireEvent.click(addLinkButton);
    expect(mockOpenQuickCapture).toHaveBeenCalledTimes(1);

    const [moreTrigger] = screen.getAllByRole('button', { name: 'More create actions' });
    fireEvent.pointerDown(moreTrigger, { button: 0 });
    fireEvent.click(moreTrigger);

    expect(screen.getByRole('menuitem', { name: /New Collection/i })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: /New Project/i })).toBeInTheDocument();
    const newTaskItem = screen.getByRole('menuitem', { name: /New Task/i });
    fireEvent.click(newTaskItem);
    expect(mockOpenCreateTask).toHaveBeenCalledTimes(1);
  });

  it('keeps fixed card heights across full and empty states and caps overflow cleanly', () => {
    const manyLinks = Array.from({ length: 6 }, (_, i) => ({
      ...mockLink,
      id: `link-${i}`,
      title: `Link item ${i}`,
    }));
    const manyTasks = Array.from({ length: 6 }, (_, i) => ({
      ...mockTask,
      id: `task-${i}`,
      title: `Task item ${i}`,
    }));
    const manyProjects = Array.from({ length: 8 }, (_, i) => ({
      ...mockProject,
      id: `proj-${i}`,
      name: `Project ${i}`,
    }));
    const manyCollections = Array.from({ length: 6 }, (_, i) => ({
      ...mockDashboardData.collections[0],
      id: `col-${i}`,
      name: `Collection ${i}`,
    }));

    const fullData: DashboardData = {
      ...mockDashboardData,
      stats: { ...mockDashboardData.stats, totalLinks: 6, pendingTasks: 6, totalCollections: 6 },
      recentlySavedLinks: manyLinks,
      actionTasks: manyTasks,
      projects: manyProjects,
      collections: manyCollections,
    };

    const { rerender } = render(
      <DashboardClient data={fullData} allLinks={manyLinks} allTasks={manyTasks} />
    );

    const recentCard = screen
      .getByRole('heading', { name: 'Recent Links' })
      .closest('.rounded-xl') as HTMLElement;
    const actionCard = screen
      .getByRole('heading', { name: 'Action Queue' })
      .closest('.rounded-xl') as HTMLElement;
    const projectsCard = screen
      .getByRole('heading', { name: 'Projects' })
      .closest('.rounded-xl') as HTMLElement;
    const libraryCard = screen
      .getByRole('heading', { name: 'Collections & Sources' })
      .closest('.rounded-xl') as HTMLElement;

    expect(recentCard.className).toContain('h-104');
    expect(actionCard.className).toContain('h-104');
    expect(projectsCard.className).toContain('h-93');
    expect(libraryCard.className).toContain('h-93');

    // Unchanged list cards stay strictly capped at 4 visible items
    expect(within(recentCard).queryByText('Link item 4')).not.toBeInTheDocument();
    expect(within(recentCard).getByRole('link', { name: /\+2 more in Library/i })).toHaveAttribute(
      'href',
      '/library'
    );
    expect(within(libraryCard).queryByText('Collection 4')).not.toBeInTheDocument();
    expect(
      within(libraryCard).getByRole('link', { name: /\+2 more collections/i })
    ).toHaveAttribute('href', '/collections');

    // Projects chart caps visible bars at 6 with quiet overflow link
    expect(within(projectsCard).queryByText('Project 6')).not.toBeInTheDocument();
    expect(within(projectsCard).getByRole('link', { name: '+2 more' })).toHaveAttribute(
      'href',
      '/projects'
    );

    // Empty state retains exact same fixed heights and shows empty placeholders
    const emptyData: DashboardData = {
      ...mockDashboardData,
      stats: {
        ...mockDashboardData.stats,
        totalLinks: 0,
        pendingTasks: 0,
        completedTasks: 0,
        totalCollections: 0,
      },
      categoryCounts: { video: 0, post: 0, reading: 0 },
      recentlySavedLinks: [],
      actionTasks: [],
      projects: [],
      collections: [],
      topSources: [],
    };
    rerender(<DashboardClient data={emptyData} allLinks={[]} allTasks={[]} />);

    expect(
      screen.getByRole('heading', { name: 'Recent Links' }).closest('.rounded-xl')?.className
    ).toContain('h-104');
    expect(
      screen.getByRole('heading', { name: 'Action Queue' }).closest('.rounded-xl')?.className
    ).toContain('h-104');
    expect(
      screen.getByRole('heading', { name: 'Projects' }).closest('.rounded-xl')?.className
    ).toContain('h-93');
    expect(
      screen.getByRole('heading', { name: 'Collections & Sources' }).closest('.rounded-xl')
        ?.className
    ).toContain('h-93');
    expect(screen.getByText('All caught up')).toBeInTheDocument();
    expect(screen.getByText('No projects yet')).toBeInTheDocument();
  });
});
