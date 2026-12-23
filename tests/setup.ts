import '@testing-library/jest-dom/vitest';
import { beforeEach } from 'vitest';
import { useTasksFilterStore, useUIStore, useVaultModalStore } from '@/stores';

beforeEach(() => {
  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.clear();
  }
  useUIStore.getState().reset();
  useTasksFilterStore.getState().clearFilters();
  useVaultModalStore.getState().reset();
});

(process.env as Record<string, string | undefined>).NODE_ENV = 'test';
process.env.NEXT_PUBLIC_APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
process.env.BETTER_AUTH_URL = process.env.BETTER_AUTH_URL || 'http://localhost:3000';
process.env.BETTER_AUTH_SECRET =
  process.env.BETTER_AUTH_SECRET || 'test-better-auth-secret-32-characters-minimum';

if (typeof window !== 'undefined' && !window.matchMedia) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }),
  });
}
