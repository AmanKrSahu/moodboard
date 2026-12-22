import { NextResponse, type NextRequest } from 'next/server';
import { getCurrentUser } from '@/lib/auth/session';
import { getUserLinks } from '@/lib/db/queries';
import { createLinkAction } from '@/lib/actions/links';
import type { SourceType } from '@/types';

const VALID_SOURCE_TYPES = new Set<SourceType>(['video', 'post', 'reading']);

export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  const collectionId = request.nextUrl.searchParams.get('collectionId') ?? undefined;
  const favoritesOnly = request.nextUrl.searchParams.get('favoritesOnly') === 'true';
  const rawType = request.nextUrl.searchParams.get('sourceType');
  const sourceType =
    rawType && VALID_SOURCE_TYPES.has(rawType as SourceType) ? (rawType as SourceType) : undefined;
  const sourceId = request.nextUrl.searchParams.get('sourceId') ?? undefined;

  const data = await getUserLinks(user.id, { collectionId, favoritesOnly, sourceType, sourceId });
  return NextResponse.json({ success: true, data });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  if (!body) {
    return NextResponse.json({ success: false, error: 'Invalid JSON payload' }, { status: 400 });
  }

  const res = await createLinkAction(body);
  if (!res.success) {
    const isDuplicate = res.code === 'DUPLICATE_URL';
    return NextResponse.json(
      {
        success: false,
        error: res.error,
        ...(res.code ? { code: res.code } : {}),
        ...(res.existingLinkId ? { existingLinkId: res.existingLinkId } : {}),
      },
      { status: isDuplicate ? 409 : 400 }
    );
  }

  return NextResponse.json({ success: true, data: res.data }, { status: 201 });
}
