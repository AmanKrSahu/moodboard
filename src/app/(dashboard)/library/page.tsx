import { Suspense } from 'react';
import type { Metadata } from 'next';
import { requireUser } from '@/lib/auth/session';
import { getUserCollections, getUserLinks, getUserTags } from '@/lib/db/queries';
import { LinkBrowser } from '@/components/links/link-browser';
import { PageHeader } from '@/components/page-header';
import { PageSkeleton } from '@/components/layout/page-skeleton';

export const metadata: Metadata = {
  title: 'Library',
};

async function LibraryContent() {
  const user = await requireUser();
  const [links, collections, tags] = await Promise.all([
    getUserLinks(user.id),
    getUserCollections(user.id),
    getUserTags(user.id),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        heading="Library"
        subheading="Browse, filter, and annotate saved videos, posts, and reading material."
      />
      <LinkBrowser links={links} collections={collections} tags={tags} />
    </div>
  );
}

export default function LibraryPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <LibraryContent />
    </Suspense>
  );
}
