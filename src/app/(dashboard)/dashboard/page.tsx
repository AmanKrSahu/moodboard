import { Suspense } from 'react';
import type { Metadata } from 'next';
import { requireUser } from '@/lib/auth/session';
import { getDashboardData, getUserLinks, getUserTasks } from '@/lib/db/queries';
import { DashboardClient } from '@/components/dashboard/dashboard-client';
import { PageSkeleton } from '@/components/layout/page-skeleton';

export const metadata: Metadata = {
  title: 'Dashboard',
};

async function DashboardContent() {
  const user = await requireUser();
  const [data, allLinks, allTasks] = await Promise.all([
    getDashboardData(user.id),
    getUserLinks(user.id),
    getUserTasks(user.id),
  ]);

  return <DashboardClient data={data} allLinks={allLinks} allTasks={allTasks} />;
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<PageSkeleton cards={4} />}>
      <DashboardContent />
    </Suspense>
  );
}
