'use client';

import * as React from 'react';
import { useApiQuery } from '@/hooks/api/use-api';
import { VAULT_QUERY_KEYS } from '@/hooks/api/use-vault';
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
  collections?: CollectionSummary[];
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

  const [linkModalOpen, setLinkModalOpen] = React.useState(false);
  const [linkQuickMode, setLinkQuickMode] = React.useState(true);
  const [editingLink, setEditingLink] = React.useState<SavedLink | null>(null);
  const [defaultCollectionId, setDefaultCollectionId] = React.useState<string | undefined>(
    undefined
  );
  const [linkCreatedCb, setLinkCreatedCb] = React.useState<{ fn?: (id?: string) => void }>({});

  const [notesModalOpen, setNotesModalOpen] = React.useState(false);
  const [notesLink, setNotesLink] = React.useState<SavedLink | null>(null);

  const [videoModalOpen, setVideoModalOpen] = React.useState(false);
  const [playingLink, setPlayingLink] = React.useState<SavedLink | null>(null);

  const [collectionModalOpen, setCollectionModalOpen] = React.useState(false);
  const [editingCollection, setEditingCollection] = React.useState<Collection | null>(null);
  const [collectionCreatedCb, setCollectionCreatedCb] = React.useState<{
    fn?: (id?: string) => void;
  }>({});

  const [projectModalOpen, setProjectModalOpen] = React.useState(false);
  const [editingProject, setEditingProject] = React.useState<Project | null>(null);
  const [projectCreatedCb, setProjectCreatedCb] = React.useState<{
    fn?: (id?: string) => void;
  }>({});

  const [sourceModalOpen, setSourceModalOpen] = React.useState(false);
  const [editingSource, setEditingSource] = React.useState<Source | null>(null);
  const [sourceCreatedCb, setSourceCreatedCb] = React.useState<{
    fn?: (id?: string) => void;
  }>({});

  const [taskModalOpen, setTaskModalOpen] = React.useState(false);
  const [editingTask, setEditingTask] = React.useState<Task | null>(null);
  const [defaultTaskLinkId, setDefaultTaskLinkId] = React.useState<string | null>(null);
  const [defaultTaskProjectId, setDefaultTaskProjectId] = React.useState<string | null>(null);
  const [defaultTaskStatus, setDefaultTaskStatus] = React.useState<TaskStatus>('todo');

  const value = React.useMemo<VaultActionsContextValue>(
    () => ({
      collections,
      projects,
      sources,
      openQuickCapture: colId => {
        setEditingLink(null);
        setLinkQuickMode(true);
        setDefaultCollectionId(colId);
        setLinkCreatedCb({});
        setLinkModalOpen(true);
      },
      openQuickCaptureAndSelect: onCreated => {
        setEditingLink(null);
        setLinkQuickMode(true);
        setDefaultCollectionId(undefined);
        setLinkCreatedCb({ fn: onCreated });
        setLinkModalOpen(true);
      },
      openAddLink: colId => {
        setEditingLink(null);
        setLinkQuickMode(false);
        setDefaultCollectionId(colId);
        setLinkCreatedCb({});
        setLinkModalOpen(true);
      },
      openEditLink: link => {
        setEditingLink(link);
        setLinkQuickMode(false);
        setDefaultCollectionId(link.collectionId);
        setLinkCreatedCb({});
        setLinkModalOpen(true);
      },
      openEditNotes: link => {
        setNotesLink(link);
        setNotesModalOpen(true);
      },
      openPlayVideo: link => {
        setPlayingLink(link);
        setVideoModalOpen(true);
      },
      openCreateCollection: () => {
        setEditingCollection(null);
        setCollectionCreatedCb({});
        setCollectionModalOpen(true);
      },
      openCreateCollectionAndSelect: onCreated => {
        setEditingCollection(null);
        setCollectionCreatedCb({ fn: onCreated });
        setCollectionModalOpen(true);
      },
      openEditCollection: collection => {
        setEditingCollection(collection);
        setCollectionCreatedCb({});
        setCollectionModalOpen(true);
      },
      openCreateProject: () => {
        setEditingProject(null);
        setProjectCreatedCb({});
        setProjectModalOpen(true);
      },
      openCreateProjectAndSelect: onCreated => {
        setEditingProject(null);
        setProjectCreatedCb({ fn: onCreated });
        setProjectModalOpen(true);
      },
      openEditProject: project => {
        setEditingProject(project);
        setProjectCreatedCb({});
        setProjectModalOpen(true);
      },
      openCreateSource: () => {
        setEditingSource(null);
        setSourceCreatedCb({});
        setSourceModalOpen(true);
      },
      openCreateSourceAndSelect: onCreated => {
        setEditingSource(null);
        setSourceCreatedCb({ fn: onCreated });
        setSourceModalOpen(true);
      },
      openEditSource: source => {
        setEditingSource(source);
        setSourceCreatedCb({});
        setSourceModalOpen(true);
      },
      openCreateTask: opts => {
        setEditingTask(null);
        setDefaultTaskLinkId(opts?.defaultLinkId ?? null);
        setDefaultTaskProjectId(opts?.defaultProjectId ?? null);
        setDefaultTaskStatus(opts?.defaultStatus ?? 'todo');
        setTaskModalOpen(true);
      },
      openEditTask: task => {
        setEditingTask(task);
        setDefaultTaskLinkId(task.linkId);
        setDefaultTaskProjectId(task.projectId ?? null);
        setDefaultTaskStatus(task.status);
        setTaskModalOpen(true);
      },
    }),
    [collections, projects, sources]
  );

  return (
    <VaultActionsContext.Provider value={value}>
      {children}

      <LinkFormModal
        open={linkModalOpen}
        onOpenChange={setLinkModalOpen}
        collections={collections}
        sources={sources}
        editingLink={editingLink}
        defaultCollectionId={defaultCollectionId}
        quickMode={linkQuickMode}
        existingLinks={linksRes?.data}
        onOpenExistingLink={existing => {
          setEditingLink(existing);
          setLinkQuickMode(false);
          setDefaultCollectionId(existing.collectionId);
          setLinkModalOpen(true);
        }}
        onSuccess={linkCreatedCb.fn}
      />

      <NotesModal open={notesModalOpen} onOpenChange={setNotesModalOpen} link={notesLink} />

      <VideoPlayerModal open={videoModalOpen} onOpenChange={setVideoModalOpen} link={playingLink} />

      <CollectionFormModal
        open={collectionModalOpen}
        onOpenChange={setCollectionModalOpen}
        editingCollection={editingCollection}
        onSuccess={collectionCreatedCb.fn}
      />

      <ProjectFormModal
        open={projectModalOpen}
        onOpenChange={setProjectModalOpen}
        editingProject={editingProject}
        onSuccess={projectCreatedCb.fn}
      />

      <SourceFormModal
        open={sourceModalOpen}
        onOpenChange={setSourceModalOpen}
        editingSource={editingSource}
        onSuccess={sourceCreatedCb.fn}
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
    </VaultActionsContext.Provider>
  );
}
