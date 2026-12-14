import { Suspense } from 'react';
import type { Metadata } from 'next';
import { requireUser } from '@/lib/auth/session';
import { getUserProjects, getUserTasks } from '@/lib/db/queries';
import { ProjectsPageView } from '@/components/projects/projects-page-view';
import { PageHeader } from '@/components/page-header';
import { PageSkeleton } from '@/components/layout/page-skeleton';

export const metadata: Metadata = {
  title: 'Projects',
};

async function ProjectsContent() {
  const user = await requireUser();
  const [projects, tasks] = await Promise.all([getUserProjects(user.id), getUserTasks(user.id)]);

  return (
    <div className="space-y-6">
      <PageHeader
        heading="Projects"
        subheading="Create, organize, and track projects across your tasks."
      />
      <ProjectsPageView initialProjects={projects} initialTasks={tasks} />
    </div>
  );
}

export default function ProjectsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ProjectsContent />
    </Suspense>
  );
}
