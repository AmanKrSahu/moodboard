import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { requireUser } from '@/lib/auth/session';
import { getLinkById, getTasksByLinkId } from '@/lib/db/queries';
import { LinkDetailClient } from '@/components/links/link-detail-client';
import { PageSkeleton } from '@/components/layout/page-skeleton';

export const metadata: Metadata = {
  title: 'Link Details',
};

async function LinkDetailContent({ params }: { params: PageProps<'/library/[id]'>['params'] }) {
  const [{ id }, user] = await Promise.all([params, requireUser()]);
  const [link, linkedTasks] = await Promise.all([
    getLinkById(user.id, id),
    getTasksByLinkId(user.id, id),
  ]);

  if (!link) {
    notFound();
  }

  return <LinkDetailClient link={link} linkedTasks={linkedTasks} />;
}

export default function LinkDetailPage(props: PageProps<'/library/[id]'>) {
  return (
    <Suspense fallback={<PageSkeleton cards={2} />}>
      <LinkDetailContent params={props.params} />
    </Suspense>
  );
}
