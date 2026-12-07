import { Suspense } from 'react';
import type { Metadata } from 'next';
import { requireUser } from '@/lib/auth/session';
import { getUserCollections } from '@/lib/db/queries';
import { CollectionsGrid } from '@/components/collections/collections-grid';
import { PageHeader } from '@/components/page-header';
import { PageSkeleton } from '@/components/layout/page-skeleton';

export const metadata: Metadata = {
  title: 'My Collections',
};

async function CollectionsContent() {
  const user = await requireUser();
  const collections = await getUserCollections(user.id);

  return (
    <div className="space-y-6">
      <PageHeader heading="My Collections" subheading="Group saved Reels by topic." />
      <CollectionsGrid collections={collections} />
    </div>
  );
}

export default function CollectionsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <CollectionsContent />
    </Suspense>
  );
}
