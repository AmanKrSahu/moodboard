export type TaskStatus = 'todo' | 'in_progress' | 'done';
export type TaskPriority = 'low' | 'medium' | 'high';
export type ProjectStatus = 'active' | 'on_hold' | 'completed';
export type SourceType = 'video' | 'post' | 'reading';
export type SourcePlatform =
  'instagram' | 'youtube' | 'tiktok' | 'x' | 'linkedin' | 'threads' | 'medium' | 'substack' | 'web';

export interface User {
  id: string;
  name: string;
  email: string;
  image?: string | null;
  createdAt: string;
}

export interface CollectionSourceCounts {
  video: number;
  post: number;
  reading: number;
}

export interface CollectionSummary {
  id: string;
  name: string;
  color: string;
  icon: string | null;
}

export interface Collection {
  id: string;
  userId: string;
  name: string;
  description: string | null;
  icon: string | null;
  color: string;
  createdAt: string;
  updatedAt: string;
  itemCount: number;
  sourceCounts: CollectionSourceCounts;
}

export interface Source {
  id: string;
  userId: string;
  name: string;
  sourceType: SourceType | null;
  domains: string | null;
  icon: string | null;
  color: string;
  createdAt: string;
  updatedAt: string;
  linkCount: number;
}

export interface Tag {
  id: string;
  name: string;
}

export interface TaskSummary {
  id: string;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string | null;
}

export interface ProjectTaskCounts {
  total: number;
  todo: number;
  in_progress: number;
  done: number;
  overdue: number;
}

export interface Project {
  id: string;
  userId: string;
  name: string;
  description: string | null;
  icon: string | null;
  color: string;
  status: ProjectStatus;
  isDefault: boolean;
  dueDate: string | null;
  createdAt: string;
  updatedAt: string;
  taskCounts: ProjectTaskCounts;
}

export interface SavedLink {
  id: string;
  userId: string;
  collectionId: string;
  collectionName: string;
  collectionColor: string;
  collectionIcon: string | null;
  collections: CollectionSummary[];
  sourceId: string | null;
  sourceName: string | null;
  sourceIcon: string | null;
  sourceColor: string | null;
  url: string;
  sourceType: SourceType;
  platform: SourcePlatform;
  title: string | null;
  description: string | null;
  thumbnailUrl: string | null;
  notes: string | null;
  isFavorite: boolean;
  isPinned: boolean;
  tags: Tag[];
  tasks: TaskSummary[];
  createdAt: string;
  updatedAt: string;
}

export interface Task {
  id: string;
  userId: string;
  projectId?: string | null;
  projectName?: string | null;
  projectColor?: string | null;
  projectIcon?: string | null;
  projectIsDefault?: boolean;
  linkId: string | null;
  linkTitle: string | null;
  linkUrl: string | null;
  linkPlatform: SourcePlatform | null;
  linkSourceType: SourceType | null;
  linkSourceId: string | null;
  linkSourceName: string | null;
  collectionId: string | null;
  collectionName: string | null;
  collectionColor: string | null;
  collections?: CollectionSummary[];
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DashboardStats {
  totalLinks: number;
  favoriteLinks: number;
  pinnedLinks: number;
  unannotatedLinks: number;
  totalCollections: number;
  totalProjects: number;
  activeProjects: number;
  onHoldProjects: number;
  completedProjects: number;
  pendingTasks: number;
  overdueTasks: number;
  dueSoonTasks: number;
  completedTasks: number;
}

export interface DashboardSourceSummary {
  id: string;
  name: string;
  icon: string | null;
  color: string;
  count: number;
}

export interface DashboardData {
  stats: DashboardStats;
  categoryCounts: CollectionSourceCounts;
  topSources: DashboardSourceSummary[];
  recentlySavedLinks: SavedLink[];
  actionTasks: Task[];
  collections: Collection[];
  projects: Project[];
}
