import { Suspense } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { ArrowLeft } from 'lucide-react';
import { requireUser } from '@/lib/auth/session';
import { getCollectionById, getUserCollections, getUserLinks, getUserTags } from '@/lib/db/queries';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/page-header';
import { CollectionIcon } from '@/components/collections/collection-icon';
import { LinkBrowser } from '@/components/links/link-browser';
import { PageSkeleton } from '@/components/layout/page-skeleton';

export const metadata: Metadata = {
  title: 'Collection Details',
};

async function CollectionDetailContent({
  params,
}: {
  params: PageProps<'/collections/[id]'>['params'];
}) {
  const [{ id }, user] = await Promise.all([params, requireUser()]);
  const [collection, allCollections, links, tags] = await Promise.all([
    getCollectionById(user.id, id),
    getUserCollections(user.id),
    getUserLinks(user.id, { collectionId: id }),
    getUserTags(user.id),
  ]);

  if (!collection) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Button variant="ghost" size="sm" asChild className="-ml-2">
          <Link href="/collections">
            <ArrowLeft className="h-4 w-4" />
            All collections
          </Link>
        </Button>

        <div className="flex items-start gap-3.5">
          <span
            className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border bg-background"
            style={{ borderColor: collection.color }}
          >
            <CollectionIcon
              name={collection.icon}
              className="h-5 w-5"
              style={{ color: collection.color }}
            />
          </span>
          <PageHeader
            className="flex-1"
            heading={
              <span className="inline-flex items-center gap-2">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: collection.color }}
                />
                <span>{collection.name}</span>
              </span>
            }
            subheading={collection.description}
          />
        </div>
      </div>

      <LinkBrowser
        links={links}
        collections={allCollections}
        tags={tags}
        fixedCollectionId={collection.id}
        emptyTitle={`No links in ${collection.name}`}
        emptyDescription="Add a link here or move one from another collection."
      />
    </div>
  );
}

export default function CollectionDetailPage(props: PageProps<'/collections/[id]'>) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <CollectionDetailContent params={props.params} />
    </Suspense>
  );
}
