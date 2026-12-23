'use client';

import * as React from 'react';
import { useApiQuery } from '@/hooks/api/use-api';
import { VAULT_QUERY_KEYS } from '@/hooks/api/use-vault';
import { useVaultModalStore } from '@/stores/vault-modal-store';
import type {
  Collection,
  CollectionSummary,
  Project,
  SavedLink,
  Source,
  SourcePlatform,
  SourceType,
  Task,
  TaskStatus,
} from '@/types';
import { CollectionFormModal } from '@/components/collections/collection-form-modal';
import { LinkFormModal } from '@/components/links/link-form-modal';
import { NotesModal } from '@/components/links/notes-modal';
import { VideoPlayerModal } from '@/components/links/video-player-modal';
import { ProjectFormModal } from '@/components/projects/project-form-modal';
import { SourceFormModal } from '@/components/sources/source-form-modal';
import { TaskFormModal } from '@/components/tasks/task-form-modal';

export interface LinkSummaryOption {
  id: string;
  title: string | null;
  url: string;
  collectionName: string;
  collectionColor?: string | null;
  collections?: CollectionSummary[];
  sourceColor?: string | null;
  platform: SourcePlatform;
  sourceType: SourceType;
}

interface VaultActionsContextValue {
  collections: Collection[];
  projects: Project[];
  sources: Source[];
  openQuickCapture: (defaultCollectionId?: string) => void;
  openQuickCaptureAndSelect: (onCreated: (id?: string) => void) => void;
  openAddLink: (defaultCollectionId?: string) => void;
  openEditLink: (link: SavedLink) => void;
  openEditNotes: (link: SavedLink) => void;
  openPlayVideo?: (link: SavedLink) => void;
  openCreateCollection: () => void;
  openCreateCollectionAndSelect: (onCreated: (id?: string) => void) => void;
  openEditCollection: (collection: Collection) => void;
  openCreateProject: () => void;
  openCreateProjectAndSelect: (onCreated: (id?: string) => void) => void;
  openEditProject: (project: Project) => void;
  openCreateSource: () => void;
  openCreateSourceAndSelect: (onCreated: (id?: string) => void) => void;
  openEditSource: (source: Source) => void;
  openCreateTask: (opts?: {
    defaultLinkId?: string | null;
    defaultProjectId?: string | null;
    defaultStatus?: TaskStatus;
  }) => void;
  openEditTask: (task: Task) => void;
}

const VaultActionsContext = React.createContext<VaultActionsContextValue | null>(null);

export function useOptionalVaultActions(): VaultActionsContextValue | null {
  return React.useContext(VaultActionsContext);
}

export function useVaultActions(): VaultActionsContextValue {
  const ctx = React.useContext(VaultActionsContext);
  if (!ctx) {
    throw new Error('useVaultActions must be used inside VaultActionsProvider');
  }
  return ctx;
}

function VaultModals({
  collections,
  projects,
  sources,
  links,
}: {
  collections: Collection[];
  projects: Project[];
  sources: Source[];
  links: LinkSummaryOption[];
}) {
  const linkModalOpen = useVaultModalStore(s => s.linkModalOpen);
  const setLinkModalOpen = useVaultModalStore(s => s.setLinkModalOpen);
  const linkQuickMode = useVaultModalStore(s => s.linkQuickMode);
  const editingLink = useVaultModalStore(s => s.editingLink);
  const defaultCollectionId = useVaultModalStore(s => s.defaultCollectionId);
  const linkOnSuccess = useVaultModalStore(s => s.linkOnSuccess);
  const openExistingLink = useVaultModalStore(s => s.openExistingLink);

  const notesModalOpen = useVaultModalStore(s => s.notesModalOpen);
  const setNotesModalOpen = useVaultModalStore(s => s.setNotesModalOpen);
  const notesLink = useVaultModalStore(s => s.notesLink);

  const videoModalOpen = useVaultModalStore(s => s.videoModalOpen);
  const setVideoModalOpen = useVaultModalStore(s => s.setVideoModalOpen);
  const playingLink = useVaultModalStore(s => s.playingLink);

  const collectionModalOpen = useVaultModalStore(s => s.collectionModalOpen);
  const setCollectionModalOpen = useVaultModalStore(s => s.setCollectionModalOpen);
  const editingCollection = useVaultModalStore(s => s.editingCollection);
  const collectionOnSuccess = useVaultModalStore(s => s.collectionOnSuccess);

  const projectModalOpen = useVaultModalStore(s => s.projectModalOpen);
  const setProjectModalOpen = useVaultModalStore(s => s.setProjectModalOpen);
  const editingProject = useVaultModalStore(s => s.editingProject);
  const projectOnSuccess = useVaultModalStore(s => s.projectOnSuccess);

  const sourceModalOpen = useVaultModalStore(s => s.sourceModalOpen);
  const setSourceModalOpen = useVaultModalStore(s => s.setSourceModalOpen);
  const editingSource = useVaultModalStore(s => s.editingSource);
  const sourceOnSuccess = useVaultModalStore(s => s.sourceOnSuccess);

  const taskModalOpen = useVaultModalStore(s => s.taskModalOpen);
  const setTaskModalOpen = useVaultModalStore(s => s.setTaskModalOpen);
  const editingTask = useVaultModalStore(s => s.editingTask);
  const defaultTaskLinkId = useVaultModalStore(s => s.defaultTaskLinkId);
  const defaultTaskProjectId = useVaultModalStore(s => s.defaultTaskProjectId);
  const defaultTaskStatus = useVaultModalStore(s => s.defaultTaskStatus);

  return (
    <>
      <LinkFormModal
        open={linkModalOpen}
        onOpenChange={setLinkModalOpen}
        collections={collections}
        sources={sources}
        editingLink={editingLink}
        defaultCollectionId={defaultCollectionId}
        quickMode={linkQuickMode}
        existingLinks={links as SavedLink[]}
        onOpenExistingLink={openExistingLink}
        onSuccess={linkOnSuccess}
      />

      <NotesModal open={notesModalOpen} onOpenChange={setNotesModalOpen} link={notesLink} />

      <VideoPlayerModal open={videoModalOpen} onOpenChange={setVideoModalOpen} link={playingLink} />

      <CollectionFormModal
        open={collectionModalOpen}
        onOpenChange={setCollectionModalOpen}
        editingCollection={editingCollection}
        onSuccess={collectionOnSuccess}
      />

      <ProjectFormModal
        open={projectModalOpen}
        onOpenChange={setProjectModalOpen}
        editingProject={editingProject}
        onSuccess={projectOnSuccess}
      />

      <SourceFormModal
        open={sourceModalOpen}
        onOpenChange={setSourceModalOpen}
        editingSource={editingSource}
        onSuccess={sourceOnSuccess}
      />

      <TaskFormModal
        open={taskModalOpen}
        onOpenChange={setTaskModalOpen}
        links={links}
        projects={projects}
        editingTask={editingTask}
        defaultLinkId={defaultTaskLinkId}
        defaultProjectId={defaultTaskProjectId}
        defaultStatus={defaultTaskStatus}
      />
    </>
  );
}

export function VaultActionsProvider({
  collections: initialCollections,
  projects: initialProjects,
  sources: initialSources,
  links: initialLinks,
  children,
}: {
  collections?: Collection[];
  projects?: Project[];
  sources?: Source[];
  links?: LinkSummaryOption[];
  children: React.ReactNode;
}) {
  const { data: collectionsRes } = useApiQuery<Collection[]>(
    VAULT_QUERY_KEYS.collections,
    '/api/collections'
  );
  const { data: projectsRes } = useApiQuery<Project[]>(VAULT_QUERY_KEYS.projects, '/api/projects');
  const { data: sourcesRes } = useApiQuery<Source[]>(VAULT_QUERY_KEYS.sources, '/api/sources');
  const { data: linksRes } = useApiQuery<SavedLink[]>(VAULT_QUERY_KEYS.links, '/api/links');

  const collections = React.useMemo(
    () => collectionsRes?.data ?? initialCollections ?? [],
    [collectionsRes?.data, initialCollections]
  );
  const projects = React.useMemo(
    () => projectsRes?.data ?? initialProjects ?? [],
    [projectsRes?.data, initialProjects]
  );
  const sources = React.useMemo(
    () => sourcesRes?.data ?? initialSources ?? [],
    [sourcesRes?.data, initialSources]
  );
  const links = React.useMemo(
    () => linksRes?.data ?? initialLinks ?? [],
    [linksRes?.data, initialLinks]
  );

  const value = React.useMemo<VaultActionsContextValue>(() => {
    const store = useVaultModalStore.getState();
    return {
      collections,
      projects,
      sources,
      openQuickCapture: store.openQuickCapture,
      openQuickCaptureAndSelect: store.openQuickCaptureAndSelect,
      openAddLink: store.openAddLink,
      openEditLink: store.openEditLink,
      openEditNotes: store.openEditNotes,
      openPlayVideo: store.openPlayVideo,
      openCreateCollection: store.openCreateCollection,
      openCreateCollectionAndSelect: store.openCreateCollectionAndSelect,
      openEditCollection: store.openEditCollection,
      openCreateProject: store.openCreateProject,
      openCreateProjectAndSelect: store.openCreateProjectAndSelect,
      openEditProject: store.openEditProject,
      openCreateSource: store.openCreateSource,
      openCreateSourceAndSelect: store.openCreateSourceAndSelect,
      openEditSource: store.openEditSource,
      openCreateTask: store.openCreateTask,
      openEditTask: store.openEditTask,
    };
  }, [collections, projects, sources]);

  return (
    <VaultActionsContext.Provider value={value}>
      {children}
      <VaultModals collections={collections} projects={projects} sources={sources} links={links} />
    </VaultActionsContext.Provider>
  );
}
