import { create } from 'zustand';
import type { TaskPriority, TaskStatus } from '@/types';

export type TaskDueFilter = 'overdue' | 'due_soon' | 'no_due_date';

interface TasksFilterState {
  search: string;
  projectFilters: string[];
  statusFilters: TaskStatus[];
  priorityFilters: TaskPriority[];
  dueFilters: TaskDueFilter[];
  collectionFilters: string[];
  sourceFilters: string[];

  setSearch: (search: string) => void;
  setProjectFilters: (projectFilters: string[]) => void;
  setStatusFilters: (statusFilters: TaskStatus[]) => void;
  setPriorityFilters: (priorityFilters: TaskPriority[]) => void;
  setDueFilters: (dueFilters: TaskDueFilter[]) => void;
  setCollectionFilters: (collectionFilters: string[]) => void;
  setSourceFilters: (sourceFilters: string[]) => void;
  clearFilters: () => void;
}

const initialState = {
  search: '',
  projectFilters: [] as string[],
  statusFilters: [] as TaskStatus[],
  priorityFilters: [] as TaskPriority[],
  dueFilters: [] as TaskDueFilter[],
  collectionFilters: [] as string[],
  sourceFilters: [] as string[],
};

export const useTasksFilterStore = create<TasksFilterState>(set => ({
  ...initialState,

  setSearch: search => set({ search }),
  setProjectFilters: projectFilters => set({ projectFilters }),
  setStatusFilters: statusFilters => set({ statusFilters }),
  setPriorityFilters: priorityFilters => set({ priorityFilters }),
  setDueFilters: dueFilters => set({ dueFilters }),
  setCollectionFilters: collectionFilters => set({ collectionFilters }),
  setSourceFilters: sourceFilters => set({ sourceFilters }),
  clearFilters: () => set(initialState),
}));
