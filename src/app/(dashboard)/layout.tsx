import { VaultActionsProvider } from '@/components/vault/vault-action-context';
import { AppShell } from '@/components/layout/app-shell';

export default function DashboardGroupLayout({ children }: { children: React.ReactNode }) {
  return (
    <VaultActionsProvider>
      <AppShell>{children}</AppShell>
    </VaultActionsProvider>
  );
}
