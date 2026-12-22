import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/session';
import { getLinkById } from '@/lib/db/queries';
import {
  deleteLinkAction,
  moveLinkCollectionAction,
  setLinkCollectionsAction,
  toggleFavoriteLinkAction,
  togglePinLinkAction,
  updateLinkAction,
  updateLinkNotesAction,
} from '@/lib/actions/links';

export async function GET(_request: Request, context: RouteContext<'/api/links/[id]'>) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;
  const link = await getLinkById(user.id, id);
  if (!link) {
    return NextResponse.json({ success: false, error: 'Saved link not found' }, { status: 404 });
  }

  return NextResponse.json({ success: true, data: link });
}

export async function PATCH(request: Request, context: RouteContext<'/api/links/[id]'>) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) {
    return NextResponse.json({ success: false, error: 'Invalid JSON payload' }, { status: 400 });
  }

  if (body.action === 'toggleFavorite') {
    const res = await toggleFavoriteLinkAction(id);
    return res.success
      ? NextResponse.json({ success: true, data: res.data })
      : NextResponse.json({ success: false, error: res.error }, { status: 400 });
  }

  if (body.action === 'togglePin') {
    const res = await togglePinLinkAction(id);
    return res.success
      ? NextResponse.json({ success: true, data: res.data })
      : NextResponse.json({ success: false, error: res.error }, { status: 400 });
  }

  if (body.action === 'notes') {
    const res = await updateLinkNotesAction({
      id,
      notes: typeof body.notes === 'string' ? body.notes : '',
    });
    return res.success
      ? NextResponse.json({ success: true })
      : NextResponse.json({ success: false, error: res.error }, { status: 400 });
  }

  if (body.action === 'collections') {
    const res = await setLinkCollectionsAction(
      id,
      Array.isArray(body.collectionIds)
        ? body.collectionIds.filter((v): v is string => typeof v === 'string')
        : []
    );
    return res.success
      ? NextResponse.json({ success: true })
      : NextResponse.json({ success: false, error: res.error }, { status: 400 });
  }

  if (body.action === 'move') {
    const res = await moveLinkCollectionAction(
      id,
      typeof body.collectionId === 'string' ? body.collectionId : ''
    );
    return res.success
      ? NextResponse.json({ success: true })
      : NextResponse.json({ success: false, error: res.error }, { status: 400 });
  }

  const res = await updateLinkAction({ ...body, id });
  if (!res.success) {
    return NextResponse.json({ success: false, error: res.error }, { status: 400 });
  }

  return NextResponse.json({ success: true });
}

export async function DELETE(_request: Request, context: RouteContext<'/api/links/[id]'>) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;
  const res = await deleteLinkAction(id);
  if (!res.success) {
    return NextResponse.json({ success: false, error: res.error }, { status: 400 });
  }

  return NextResponse.json({ success: true });
}
