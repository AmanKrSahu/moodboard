import { Suspense } from 'react';
import type { Metadata } from 'next';
import { requireUser } from '@/lib/auth/session';
import { getUserCollections, getUserLinks, getUserTags } from '@/lib/db/queries';
import { LinkBrowser } from '@/components/links/link-browser';
import { PageHeader } from '@/components/page-header';
import { PageSkeleton } from '@/components/layout/page-skeleton';

export const metadata: Metadata = {
  title: 'Favorites',
};

async function FavoritesContent() {
  const user = await requireUser();
  const [links, collections, tags] = await Promise.all([
    getUserLinks(user.id, { favoritesOnly: true }),
    getUserCollections(user.id),
    getUserTags(user.id),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader heading="Favorites" subheading="Starred links for quick access." />
      <LinkBrowser
        links={links}
        collections={collections}
        tags={tags}
        favoritesOnly
        emptyTitle="No favorites yet"
        emptyDescription="Star any link with the heart icon to save it here."
      />
    </div>
  );
}

export default function FavoritesPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <FavoritesContent />
    </Suspense>
  );
}
