import { describe, expect, it, vi } from 'vitest';
import { useTasksFilterStore, useUIStore, useVaultModalStore } from '@/stores';
import type { Collection, Project, SavedLink, Source, Task } from '@/types';

describe('Zustand stores', () => {
  describe('useUIStore', () => {
    it('toggles sidebarCollapsed and updates view/tab preferences', () => {
      const store = useUIStore.getState();
      expect(store.sidebarCollapsed).toBe(false);
      expect(store.linkViewMode).toBe('grid');
      expect(store.taskViewMode).toBe('kanban');
      expect(store.dashboardLibraryTab).toBe('collections');

      store.toggleSidebarCollapsed();
      expect(useUIStore.getState().sidebarCollapsed).toBe(true);

      store.setLinkViewMode('list');
      store.setTaskViewMode('list');
      store.setDashboardLibraryTab('sources');
      store.setMobileMenuOpen(true);

      const updated = useUIStore.getState();
      expect(updated.linkViewMode).toBe('list');
      expect(updated.taskViewMode).toBe('list');
      expect(updated.dashboardLibraryTab).toBe('sources');
      expect(updated.mobileMenuOpen).toBe(true);
    });
  });

  describe('useTasksFilterStore', () => {
    it('updates and clears all task filters', () => {
      const store = useTasksFilterStore.getState();
      store.setSearch('design');
      store.setProjectFilters(['proj-1']);
      store.setStatusFilters(['todo', 'in_progress']);
      store.setPriorityFilters(['high']);
      store.setDueFilters(['overdue']);
      store.setCollectionFilters(['col-1']);
      store.setSourceFilters(['src-1']);

      expect(useTasksFilterStore.getState().search).toBe('design');
      expect(useTasksFilterStore.getState().projectFilters).toEqual(['proj-1']);
      expect(useTasksFilterStore.getState().statusFilters).toEqual(['todo', 'in_progress']);
      expect(useTasksFilterStore.getState().priorityFilters).toEqual(['high']);
      expect(useTasksFilterStore.getState().dueFilters).toEqual(['overdue']);
      expect(useTasksFilterStore.getState().collectionFilters).toEqual(['col-1']);
      expect(useTasksFilterStore.getState().sourceFilters).toEqual(['src-1']);

      useTasksFilterStore.getState().clearFilters();
      const cleared = useTasksFilterStore.getState();
      expect(cleared.search).toBe('');
      expect(cleared.projectFilters).toEqual([]);
      expect(cleared.statusFilters).toEqual([]);
      expect(cleared.priorityFilters).toEqual([]);
      expect(cleared.dueFilters).toEqual([]);
      expect(cleared.collectionFilters).toEqual([]);
      expect(cleared.sourceFilters).toEqual([]);
    });
  });

  describe('useVaultModalStore', () => {
    it('manages link, notes, video, collection, project, source, and task modal state', () => {
      const onCreated = vi.fn();
      const mockLink = {
        id: 'link-1',
        collectionId: 'col-1',
      } as SavedLink;
      const mockCollection = { id: 'col-1', name: 'Ideas' } as Collection;
      const mockProject = { id: 'proj-1', name: 'Launch' } as Project;
      const mockSource = { id: 'src-1', name: 'YouTube' } as Source;
      const mockTask = {
        id: 'task-1',
        linkId: 'link-1',
        projectId: 'proj-1',
        status: 'in_progress',
      } as Task;

      useVaultModalStore.getState().openQuickCaptureAndSelect(onCreated);
      expect(useVaultModalStore.getState().linkModalOpen).toBe(true);
      expect(useVaultModalStore.getState().linkQuickMode).toBe(true);
      expect(useVaultModalStore.getState().linkOnSuccess).toBe(onCreated);

      useVaultModalStore.getState().openEditLink(mockLink);
      expect(useVaultModalStore.getState().linkQuickMode).toBe(false);
      expect(useVaultModalStore.getState().editingLink).toBe(mockLink);
      expect(useVaultModalStore.getState().defaultCollectionId).toBe('col-1');

      useVaultModalStore.getState().openEditNotes(mockLink);
      expect(useVaultModalStore.getState().notesModalOpen).toBe(true);
      expect(useVaultModalStore.getState().notesLink).toBe(mockLink);

      useVaultModalStore.getState().openPlayVideo(mockLink);
      expect(useVaultModalStore.getState().videoModalOpen).toBe(true);
      expect(useVaultModalStore.getState().playingLink).toBe(mockLink);

      useVaultModalStore.getState().openEditCollection(mockCollection);
      expect(useVaultModalStore.getState().collectionModalOpen).toBe(true);
      expect(useVaultModalStore.getState().editingCollection).toBe(mockCollection);

      useVaultModalStore.getState().openEditProject(mockProject);
      expect(useVaultModalStore.getState().projectModalOpen).toBe(true);
      expect(useVaultModalStore.getState().editingProject).toBe(mockProject);

      useVaultModalStore.getState().openEditSource(mockSource);
      expect(useVaultModalStore.getState().sourceModalOpen).toBe(true);
      expect(useVaultModalStore.getState().editingSource).toBe(mockSource);

      useVaultModalStore.getState().openEditTask(mockTask);
      expect(useVaultModalStore.getState().taskModalOpen).toBe(true);
      expect(useVaultModalStore.getState().editingTask).toBe(mockTask);
      expect(useVaultModalStore.getState().defaultTaskLinkId).toBe('link-1');
      expect(useVaultModalStore.getState().defaultTaskProjectId).toBe('proj-1');
      expect(useVaultModalStore.getState().defaultTaskStatus).toBe('in_progress');
    });
  });
});
