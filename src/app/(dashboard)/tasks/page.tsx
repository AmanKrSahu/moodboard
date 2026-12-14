import { Suspense } from 'react';
import type { Metadata } from 'next';
import { requireUser } from '@/lib/auth/session';
import { getUserCollections, getUserProjects, getUserTasks } from '@/lib/db/queries';
import { TasksBoard } from '@/components/tasks/tasks-board';
import { PageHeader } from '@/components/page-header';
import { PageSkeleton } from '@/components/layout/page-skeleton';

export const metadata: Metadata = {
  title: 'Tasks',
};

async function TasksContent() {
  const user = await requireUser();
  const [tasks, collections, projects] = await Promise.all([
    getUserTasks(user.id),
    getUserCollections(user.id),
    getUserProjects(user.id),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        heading="Tasks"
        subheading="Organize and track action items across your projects and saved links."
      />
      <TasksBoard initialTasks={tasks} collections={collections} initialProjects={projects} />
    </div>
  );
}

export default function TasksPage() {
  return (
    <Suspense fallback={<PageSkeleton cards={3} />}>
      <TasksContent />
    </Suspense>
  );
}
