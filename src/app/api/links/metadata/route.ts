import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/session';
import { fetchLinkMetadataPreview } from '@/lib/utils/link-metadata';
import { normalizeSourceUrl } from '@/lib/utils/source';

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as { url?: unknown } | null;
  const rawUrl = typeof body?.url === 'string' ? body.url : '';
  const check = normalizeSourceUrl(rawUrl);

  if (!check.valid) {
    return NextResponse.json({ success: false, error: check.error }, { status: 400 });
  }

  const preview = await fetchLinkMetadataPreview(check.normalizedUrl);
  return NextResponse.json({ success: true, data: preview });
}
