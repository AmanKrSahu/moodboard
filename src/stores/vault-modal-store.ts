import { create } from 'zustand';
import type { Collection, Project, SavedLink, Source, Task, TaskStatus } from '@/types';

type CreatedCallback = ((id?: string) => void) | undefined;

export interface OpenCreateTaskOptions {
  defaultLinkId?: string | null;
  defaultProjectId?: string | null;
  defaultStatus?: TaskStatus;
}

interface VaultModalState {
  // Link modal
  linkModalOpen: boolean;
  linkQuickMode: boolean;
  editingLink: SavedLink | null;
  defaultCollectionId: string | undefined;
  linkOnSuccess: CreatedCallback;

  // Notes modal
  notesModalOpen: boolean;
  notesLink: SavedLink | null;

  // Video player modal
  videoModalOpen: boolean;
  playingLink: SavedLink | null;

  // Collection modal
  collectionModalOpen: boolean;
  editingCollection: Collection | null;
  collectionOnSuccess: CreatedCallback;

  // Project modal
  projectModalOpen: boolean;
  editingProject: Project | null;
  projectOnSuccess: CreatedCallback;

  // Source modal
  sourceModalOpen: boolean;
  editingSource: Source | null;
  sourceOnSuccess: CreatedCallback;

  // Task modal
  taskModalOpen: boolean;
  editingTask: Task | null;
  defaultTaskLinkId: string | null;
  defaultTaskProjectId: string | null;
  defaultTaskStatus: TaskStatus;

  // Actions
  setLinkModalOpen: (open: boolean) => void;
  openQuickCapture: (defaultCollectionId?: string) => void;
  openQuickCaptureAndSelect: (onCreated: (id?: string) => void) => void;
  openAddLink: (defaultCollectionId?: string) => void;
  openEditLink: (link: SavedLink) => void;
  openExistingLink: (link: SavedLink) => void;

  setNotesModalOpen: (open: boolean) => void;
  openEditNotes: (link: SavedLink) => void;

  setVideoModalOpen: (open: boolean) => void;
  openPlayVideo: (link: SavedLink) => void;

  setCollectionModalOpen: (open: boolean) => void;
  openCreateCollection: () => void;
  openCreateCollectionAndSelect: (onCreated: (id?: string) => void) => void;
  openEditCollection: (collection: Collection) => void;

  setProjectModalOpen: (open: boolean) => void;
  openCreateProject: () => void;
  openCreateProjectAndSelect: (onCreated: (id?: string) => void) => void;
  openEditProject: (project: Project) => void;

  setSourceModalOpen: (open: boolean) => void;
  openCreateSource: () => void;
  openCreateSourceAndSelect: (onCreated: (id?: string) => void) => void;
  openEditSource: (source: Source) => void;

  setTaskModalOpen: (open: boolean) => void;
  openCreateTask: (opts?: OpenCreateTaskOptions) => void;
  openEditTask: (task: Task) => void;

  reset: () => void;
}

const initialState = {
  linkModalOpen: false,
  linkQuickMode: true,
  editingLink: null,
  defaultCollectionId: undefined,
  linkOnSuccess: undefined,

  notesModalOpen: false,
  notesLink: null,

  videoModalOpen: false,
  playingLink: null,

  collectionModalOpen: false,
  editingCollection: null,
  collectionOnSuccess: undefined,

  projectModalOpen: false,
  editingProject: null,
  projectOnSuccess: undefined,

  sourceModalOpen: false,
  editingSource: null,
  sourceOnSuccess: undefined,

  taskModalOpen: false,
  editingTask: null,
  defaultTaskLinkId: null,
  defaultTaskProjectId: null,
  defaultTaskStatus: 'todo' as TaskStatus,
};

export const useVaultModalStore = create<VaultModalState>(set => ({
  ...initialState,

  setLinkModalOpen: open => set({ linkModalOpen: open }),
  openQuickCapture: defaultCollectionId =>
    set({
      editingLink: null,
      linkQuickMode: true,
      defaultCollectionId,
      linkOnSuccess: undefined,
      linkModalOpen: true,
    }),
  openQuickCaptureAndSelect: onCreated =>
    set({
      editingLink: null,
      linkQuickMode: true,
      defaultCollectionId: undefined,
      linkOnSuccess: onCreated,
      linkModalOpen: true,
    }),
  openAddLink: defaultCollectionId =>
    set({
      editingLink: null,
      linkQuickMode: false,
      defaultCollectionId,
      linkOnSuccess: undefined,
      linkModalOpen: true,
    }),
  openEditLink: link =>
    set({
      editingLink: link,
      linkQuickMode: false,
      defaultCollectionId: link.collectionId,
      linkOnSuccess: undefined,
      linkModalOpen: true,
    }),
  openExistingLink: link =>
    set({
      editingLink: link,
      linkQuickMode: false,
      defaultCollectionId: link.collectionId,
      linkModalOpen: true,
    }),

  setNotesModalOpen: open => set({ notesModalOpen: open }),
  openEditNotes: link => set({ notesLink: link, notesModalOpen: true }),

  setVideoModalOpen: open => set({ videoModalOpen: open }),
  openPlayVideo: link => set({ playingLink: link, videoModalOpen: true }),

  setCollectionModalOpen: open => set({ collectionModalOpen: open }),
  openCreateCollection: () =>
    set({
      editingCollection: null,
      collectionOnSuccess: undefined,
      collectionModalOpen: true,
    }),
  openCreateCollectionAndSelect: onCreated =>
    set({
      editingCollection: null,
      collectionOnSuccess: onCreated,
      collectionModalOpen: true,
    }),
  openEditCollection: collection =>
    set({
      editingCollection: collection,
      collectionOnSuccess: undefined,
      collectionModalOpen: true,
    }),

  setProjectModalOpen: open => set({ projectModalOpen: open }),
  openCreateProject: () =>
    set({
      editingProject: null,
      projectOnSuccess: undefined,
      projectModalOpen: true,
    }),
  openCreateProjectAndSelect: onCreated =>
    set({
      editingProject: null,
      projectOnSuccess: onCreated,
      projectModalOpen: true,
    }),
  openEditProject: project =>
    set({
      editingProject: project,
      projectOnSuccess: undefined,
      projectModalOpen: true,
    }),

  setSourceModalOpen: open => set({ sourceModalOpen: open }),
  openCreateSource: () =>
    set({
      editingSource: null,
      sourceOnSuccess: undefined,
      sourceModalOpen: true,
    }),
  openCreateSourceAndSelect: onCreated =>
    set({
      editingSource: null,
      sourceOnSuccess: onCreated,
      sourceModalOpen: true,
    }),
  openEditSource: source =>
    set({
      editingSource: source,
      sourceOnSuccess: undefined,
      sourceModalOpen: true,
    }),

  setTaskModalOpen: open => set({ taskModalOpen: open }),
  openCreateTask: opts =>
    set({
      editingTask: null,
      defaultTaskLinkId: opts?.defaultLinkId ?? null,
      defaultTaskProjectId: opts?.defaultProjectId ?? null,
      defaultTaskStatus: opts?.defaultStatus ?? 'todo',
      taskModalOpen: true,
    }),
  openEditTask: task =>
    set({
      editingTask: task,
      defaultTaskLinkId: task.linkId,
      defaultTaskProjectId: task.projectId ?? null,
      defaultTaskStatus: task.status,
      taskModalOpen: true,
    }),

  reset: () => set(initialState),
}));
