import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { requireUser } from '@/lib/auth/session';
import { getProjectById, getUserProjects, getUserTasks } from '@/lib/db/queries';
import { ProjectsPageView } from '@/components/projects/projects-page-view';
import { PageHeader } from '@/components/page-header';
import { PageSkeleton } from '@/components/layout/page-skeleton';

export const metadata: Metadata = {
  title: 'Project Details',
};

async function ProjectDetailContent({ params }: { params: PageProps<'/projects/[id]'>['params'] }) {
  const [{ id }, user] = await Promise.all([params, requireUser()]);
  const [project, projects, tasks] = await Promise.all([
    getProjectById(user.id, id),
    getUserProjects(user.id),
    getUserTasks(user.id),
  ]);

  if (!project) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <PageHeader
        heading={project.name}
        subheading={project.description || 'Track project progress and tasks.'}
      />
      <ProjectsPageView
        initialProjects={projects}
        initialTasks={tasks}
        initialSelectedProjectId={project.id}
        backHref="/projects"
      />
    </div>
  );
}

export default function ProjectDetailPage({ params }: PageProps<'/projects/[id]'>) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ProjectDetailContent params={params} />
    </Suspense>
  );
}
