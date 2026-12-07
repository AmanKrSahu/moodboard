import { Suspense } from 'react';
import type { Metadata } from 'next';
import { requireUser } from '@/lib/auth/session';
import { getUserSources } from '@/lib/db/queries';
import { SettingsClient } from '@/components/settings/settings-client';
import { PageSkeleton } from '@/components/layout/page-skeleton';

export const metadata: Metadata = {
  title: 'Settings',
};

async function SettingsContent() {
  const user = await requireUser();
  const sources = await getUserSources(user.id);
  return <SettingsClient user={user} sources={sources} />;
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<PageSkeleton cards={3} />}>
      <SettingsContent />
    </Suspense>
  );
}
