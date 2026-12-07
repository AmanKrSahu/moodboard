import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/session';
import { getDashboardData } from '@/lib/db/queries';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  const data = await getDashboardData(user.id);
  return NextResponse.json({ success: true, data });
}
