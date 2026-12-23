import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export type LinkViewMode = 'grid' | 'list';
export type TaskViewMode = 'kanban' | 'list';
export type DashboardLibraryTab = 'collections' | 'sources';

interface UIState {
  sidebarCollapsed: boolean;
  mobileMenuOpen: boolean;
  linkViewMode: LinkViewMode;
  taskViewMode: TaskViewMode;
  dashboardLibraryTab: DashboardLibraryTab;

  setSidebarCollapsed: (collapsed: boolean) => void;
  toggleSidebarCollapsed: () => void;
  setMobileMenuOpen: (open: boolean) => void;
  setLinkViewMode: (mode: LinkViewMode) => void;
  setTaskViewMode: (mode: TaskViewMode) => void;
  setDashboardLibraryTab: (tab: DashboardLibraryTab) => void;
  reset: () => void;
}

const initialState = {
  sidebarCollapsed: false,
  mobileMenuOpen: false,
  linkViewMode: 'grid' as LinkViewMode,
  taskViewMode: 'kanban' as TaskViewMode,
  dashboardLibraryTab: 'collections' as DashboardLibraryTab,
};

export const useUIStore = create<UIState>()(
  persist(
    set => ({
      ...initialState,

      setSidebarCollapsed: sidebarCollapsed => set({ sidebarCollapsed }),
      toggleSidebarCollapsed: () => set(state => ({ sidebarCollapsed: !state.sidebarCollapsed })),
      setMobileMenuOpen: mobileMenuOpen => set({ mobileMenuOpen }),
      setLinkViewMode: linkViewMode => set({ linkViewMode }),
      setTaskViewMode: taskViewMode => set({ taskViewMode }),
      setDashboardLibraryTab: dashboardLibraryTab => set({ dashboardLibraryTab }),
      reset: () => set(initialState),
    }),
    {
      name: 'moodboard-ui-preferences',
      storage: createJSONStorage(() => localStorage),
      // Skip automatic SSR hydration; rehydrate explicitly in a client useEffect
      skipHydration: true,
      partialize: state => ({
        sidebarCollapsed: state.sidebarCollapsed,
        linkViewMode: state.linkViewMode,
        taskViewMode: state.taskViewMode,
        dashboardLibraryTab: state.dashboardLibraryTab,
      }),
    }
  )
);
