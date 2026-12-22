'use client';

import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { apiClient, useApiQuery } from '@/hooks/api/use-api';
import type {
  Collection,
  DashboardData,
  Project,
  ProjectStatus,
  SavedLink,
  Source,
  SourceType,
  Task,
  TaskStatus,
} from '@/types';
import type { CollectionInput } from '@/lib/validations/collection';
import type { ProjectInput } from '@/lib/validations/project';
import type { SourceInput } from '@/lib/validations/source';
import type { CreateLinkInput, UpdateLinkInput } from '@/lib/validations/link';
import type { CreateTaskInput, UpdateTaskInput } from '@/lib/validations/task';

export const VAULT_QUERY_KEYS = {
  dashboard: ['vault', 'dashboard'] as const,
  collections: ['vault', 'collections'] as const,
  projects: ['vault', 'projects'] as const,
  sources: ['vault', 'sources'] as const,
  links: ['vault', 'links'] as const,
  tasks: ['vault', 'tasks'] as const,
};

export function useInvalidateVault() {
  const queryClient = useQueryClient();
  const router = useRouter();

  return async () => {
    await queryClient.invalidateQueries({ queryKey: ['vault'] });
    router.refresh();
  };
}

export function useDashboardQuery(initialData: DashboardData) {
  return useApiQuery<DashboardData>(VAULT_QUERY_KEYS.dashboard, '/api/dashboard', undefined, {
    initialData: { success: true, data: initialData },
  });
}

export function useCollectionsQuery(initialData: Collection[]) {
  return useApiQuery<Collection[]>(VAULT_QUERY_KEYS.collections, '/api/collections', undefined, {
    initialData: { success: true, data: initialData },
  });
}

export function useSourcesQuery(initialData?: Source[]) {
  return useApiQuery<Source[]>(
    VAULT_QUERY_KEYS.sources,
    '/api/sources',
    undefined,
    initialData ? { initialData: { success: true, data: initialData } } : undefined
  );
}

export function useLinksQuery(
  initialData: SavedLink[],
  options?: {
    collectionId?: string;
    favoritesOnly?: boolean;
    sourceType?: SourceType;
    sourceId?: string;
  }
) {
  return useApiQuery<SavedLink[]>(
    VAULT_QUERY_KEYS.links,
    '/api/links',
    {
      collectionId: options?.collectionId,
      favoritesOnly: options?.favoritesOnly ? 'true' : undefined,
      sourceType: options?.sourceType,
      sourceId: options?.sourceId,
    },
    {
      initialData: { success: true, data: initialData },
    }
  );
}

export function useTasksQuery(initialData: Task[]) {
  return useApiQuery<Task[]>(VAULT_QUERY_KEYS.tasks, '/api/tasks', undefined, {
    initialData: { success: true, data: initialData },
  });
}

export function useProjectsQuery(initialData?: Project[]) {
  return useApiQuery<Project[]>(
    VAULT_QUERY_KEYS.projects,
    '/api/projects',
    undefined,
    initialData ? { initialData: { success: true, data: initialData } } : undefined
  );
}

export function useProjectMutations() {
  const invalidate = useInvalidateVault();

  return {
    createProject: async (input: ProjectInput) => {
      const res = await apiClient<{ id: string }>('/api/projects', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      await invalidate();
      return res;
    },
    updateProject: async (id: string, input: ProjectInput) => {
      const res = await apiClient(`/api/projects/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(input),
      });
      await invalidate();
      return res;
    },
    updateProjectStatus: async (id: string, status: ProjectStatus) => {
      const res = await apiClient(`/api/projects/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ action: 'status', status }),
      });
      await invalidate();
      return res;
    },
    deleteProject: async (id: string) => {
      const res = await apiClient<{ movedCount: number }>(`/api/projects/${id}`, {
        method: 'DELETE',
      });
      await invalidate();
      return res;
    },
  };
}

export function useSourceMutations() {
  const invalidate = useInvalidateVault();

  return {
    createSource: async (input: SourceInput) => {
      const res = await apiClient<{ id: string }>('/api/sources', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      await invalidate();
      return res;
    },
    updateSource: async (id: string, input: SourceInput) => {
      const res = await apiClient(`/api/sources/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(input),
      });
      await invalidate();
      return res;
    },
    deleteSource: async (id: string) => {
      const res = await apiClient<{ unlinkedCount: number }>(`/api/sources/${id}`, {
        method: 'DELETE',
      });
      await invalidate();
      return res;
    },
  };
}

export function useCollectionMutations() {
  const invalidate = useInvalidateVault();

  return {
    createCollection: async (input: CollectionInput) => {
      const res = await apiClient<{ id: string }>('/api/collections', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      await invalidate();
      return res;
    },
    updateCollection: async (id: string, input: CollectionInput) => {
      const res = await apiClient(`/api/collections/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(input),
      });
      await invalidate();
      return res;
    },
    deleteCollection: async (id: string) => {
      const res = await apiClient<{ movedCount: number; removedFromCount?: number }>(
        `/api/collections/${id}`,
        {
          method: 'DELETE',
        }
      );
      await invalidate();
      return res;
    },
  };
}

export function useLinkMutations() {
  const invalidate = useInvalidateVault();

  return {
    createLink: async (input: CreateLinkInput) => {
      const res = await apiClient<{ id: string }>('/api/links', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      await invalidate();
      return res;
    },
    updateLink: async (input: UpdateLinkInput) => {
      const res = await apiClient(`/api/links/${input.id}`, {
        method: 'PATCH',
        body: JSON.stringify(input),
      });
      await invalidate();
      return res;
    },
    updateLinkNotes: async (id: string, notes: string) => {
      const res = await apiClient(`/api/links/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ action: 'notes', notes }),
      });
      await invalidate();
      return res;
    },
    setLinkCollections: async (id: string, collectionIds: string[]) => {
      const res = await apiClient(`/api/links/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ action: 'collections', collectionIds }),
      });
      await invalidate();
      return res;
    },
    moveLinkCollection: async (id: string, collectionId: string) => {
      const res = await apiClient(`/api/links/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ action: 'move', collectionId }),
      });
      await invalidate();
      return res;
    },
    toggleFavoriteLink: async (id: string) => {
      const res = await apiClient<{ isFavorite: boolean }>(`/api/links/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ action: 'toggleFavorite' }),
      });
      await invalidate();
      return res;
    },
    togglePinLink: async (id: string) => {
      const res = await apiClient<{ isPinned: boolean }>(`/api/links/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ action: 'togglePin' }),
      });
      await invalidate();
      return res;
    },
    deleteLink: async (id: string) => {
      const res = await apiClient(`/api/links/${id}`, {
        method: 'DELETE',
      });
      await invalidate();
      return res;
    },
  };
}

export function useTaskMutations() {
  const invalidate = useInvalidateVault();

  return {
    createTask: async (input: CreateTaskInput) => {
      const res = await apiClient<{ id: string }>('/api/tasks', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      await invalidate();
      return res;
    },
    updateTask: async (input: UpdateTaskInput) => {
      const res = await apiClient(`/api/tasks/${input.id}`, {
        method: 'PATCH',
        body: JSON.stringify(input),
      });
      await invalidate();
      return res;
    },
    updateTaskStatus: async (id: string, status: TaskStatus) => {
      const res = await apiClient(`/api/tasks/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ action: 'status', status }),
      });
      await invalidate();
      return res;
    },
    deleteTask: async (id: string) => {
      const res = await apiClient(`/api/tasks/${id}`, {
        method: 'DELETE',
      });
      await invalidate();
      return res;
    },
  };
}
