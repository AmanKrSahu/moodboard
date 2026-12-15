import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/session';
import { createThumbnailImageResponse, fetchSafeThumbnailImage } from '@/lib/utils/link-metadata';

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const targetUrl = searchParams.get('url')?.trim() ?? '';
  if (!targetUrl) {
    return NextResponse.json({ success: false, error: 'Missing image URL' }, { status: 400 });
  }

  const payload = await fetchSafeThumbnailImage(targetUrl);
  if (!payload) {
    return NextResponse.json({ success: false, error: 'Thumbnail unavailable' }, { status: 404 });
  }

  return createThumbnailImageResponse(payload);
}
