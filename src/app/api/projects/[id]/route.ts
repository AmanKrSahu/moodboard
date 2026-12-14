import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/session';
import {
  deleteProjectAction,
  updateProjectAction,
  updateProjectStatusAction,
} from '@/lib/actions/projects';
import type { ProjectStatus } from '@/types';

export async function PATCH(request: Request, context: RouteContext<'/api/projects/[id]'>) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) {
    return NextResponse.json({ success: false, error: 'Invalid JSON payload' }, { status: 400 });
  }

  if (body.action === 'status') {
    const res = await updateProjectStatusAction(id, body.status as ProjectStatus);
    return res.success
      ? NextResponse.json({ success: true })
      : NextResponse.json({ success: false, error: res.error }, { status: 400 });
  }

  const res = await updateProjectAction(
    id,
    body as unknown as Parameters<typeof updateProjectAction>[1]
  );
  if (!res.success) {
    return NextResponse.json({ success: false, error: res.error }, { status: 400 });
  }

  return NextResponse.json({ success: true });
}

export async function DELETE(_request: Request, context: RouteContext<'/api/projects/[id]'>) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;
  const res = await deleteProjectAction(id);
  if (!res.success) {
    return NextResponse.json({ success: false, error: res.error }, { status: 400 });
  }

  return NextResponse.json({ success: true, data: res.data });
}
