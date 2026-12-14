'use client';

import * as React from 'react';
import { useProjectsQuery, useTasksQuery } from '@/hooks/api/use-vault';
import type { Project, Task } from '@/types';
import { ProjectTracker } from '@/components/projects/project-tracker';
import { DeleteTaskDialog, useOptimisticTaskList } from '@/components/tasks/task-board-helpers';

export function ProjectsPageView({
  initialProjects,
  initialTasks,
  initialSelectedProjectId = null,
  backHref,
}: {
  initialProjects: Project[];
  initialTasks: Task[];
  initialSelectedProjectId?: string | null;
  backHref?: string;
}) {
  const { data: projectsResponse } = useProjectsQuery(initialProjects);
  const { data: tasksResponse } = useTasksQuery(initialTasks);

  const projects = React.useMemo(
    () => projectsResponse?.data ?? initialProjects,
    [projectsResponse?.data, initialProjects]
  );
  const serverTasks = React.useMemo(
    () => tasksResponse?.data ?? initialTasks,
    [tasksResponse?.data, initialTasks]
  );

  const [selectedProjectId, setSelectedProjectId] = React.useState<string | null>(
    initialSelectedProjectId
  );

  const { tasks, deletingTask, setDeletingTask, deleting, handleStatusChange, handleDeleteTask } =
    useOptimisticTaskList(serverTasks);

  return (
    <>
      <ProjectTracker
        projects={projects}
        tasks={tasks}
        selectedProjectId={selectedProjectId}
        onSelectProject={setSelectedProjectId}
        onTaskStatusChange={handleStatusChange}
        onDeleteTask={setDeletingTask}
        backHref={backHref}
      />

      <DeleteTaskDialog
        task={deletingTask}
        deleting={deleting}
        onCancel={() => setDeletingTask(null)}
        onConfirm={handleDeleteTask}
      />
    </>
  );
}
