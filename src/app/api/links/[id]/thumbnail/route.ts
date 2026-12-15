import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/session';
import { getPrisma } from '@/lib/db/prisma';
import {
  createThumbnailImageResponse,
  fetchLinkMetadataPreview,
  fetchSafeThumbnailImage,
} from '@/lib/utils/link-metadata';

export async function GET(_request: Request, context: RouteContext<'/api/links/[id]/thumbnail'>) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;
  const prisma = getPrisma();
  const link = await prisma.savedLink.findFirst({
    where: { id, userId: user.id },
    select: { id: true, url: true, thumbnailUrl: true },
  });

  if (!link) {
    return NextResponse.json({ success: false, error: 'Saved link not found' }, { status: 404 });
  }

  if (link.thumbnailUrl) {
    const existing = await fetchSafeThumbnailImage(link.thumbnailUrl);
    if (existing) {
      return createThumbnailImageResponse(existing);
    }
  }

  // Signed CDN thumbnails (e.g. Instagram / TikTok) expire over time; refresh on demand.
  const preview = await fetchLinkMetadataPreview(link.url);
  if (preview.thumbnailUrl) {
    const refreshed = await fetchSafeThumbnailImage(preview.thumbnailUrl);
    if (refreshed) {
      if (preview.thumbnailUrl !== link.thumbnailUrl) {
        await prisma.savedLink
          .updateMany({
            where: { id: link.id, userId: user.id },
            data: { thumbnailUrl: preview.thumbnailUrl },
          })
          .catch(() => {});
      }
      return createThumbnailImageResponse(refreshed);
    }
  }

  return NextResponse.json({ success: false, error: 'Thumbnail unavailable' }, { status: 404 });
}
