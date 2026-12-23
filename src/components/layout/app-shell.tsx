'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AlignJustify, Heart, PanelLeft } from 'lucide-react';
import { cn } from '@/lib/utils';
import { MOBILE_BOTTOM_NAV, SIDEBAR_NAV_GROUPS } from '@/constants/navigation.constant';
import { useVaultActions } from '@/components/vault/vault-action-context';
import { useUIStore } from '@/stores/ui-store';
import { ThemeToggle } from '@/components/layout/theme-toggle';
import { SidebarUser } from '@/components/layout/sidebar-user';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { Button } from '@/components/ui/button';
import type { User } from '@/types';

const SEGMENT_LABELS: Record<string, string> = {
  dashboard: 'home',
  collections: 'collections',
  library: 'library',
  projects: 'projects',
  tasks: 'tasks',
  favorites: 'favorites',
  settings: 'settings',
};

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isNavActive(pathname: string | null, href: string) {
  if (!pathname) return false;
  return pathname === href || pathname.startsWith(`${href}/`);
}

function getBreadcrumbItems(
  pathname: string,
  collections: { id: string; name: string }[],
  projects: { id: string; name: string }[]
) {
  const cleanPath = pathname.replace(/\/+$/, '');
  const segments = cleanPath.split('/').filter(Boolean);

  if (segments.length === 0 || (segments.length === 1 && segments[0] === 'dashboard')) {
    return [{ title: 'home', href: '/dashboard', isLast: true }];
  }

  const items = [{ title: 'home', href: '/dashboard', isLast: false }];
  let accumulated = '';

  segments.forEach((seg, index) => {
    accumulated += `/${seg}`;
    const isLast = index === segments.length - 1;
    let title = SEGMENT_LABELS[seg] ?? seg;

    if (UUID_REGEX.test(seg)) {
      const matchedCollection = collections.find(c => c.id === seg);
      const matchedProject = projects.find(p => p.id === seg);
      title = matchedCollection?.name ?? matchedProject?.name ?? 'details';
    }

    items.push({ title, href: accumulated, isLast });
  });

  return items;
}

function NavbarBreadcrumbs({
  collections,
  projects,
}: {
  collections: { id: string; name: string }[];
  projects: { id: string; name: string }[];
}) {
  const pathname = usePathname() || '/dashboard';
  const items = getBreadcrumbItems(pathname, collections, projects);

  return (
    <Breadcrumb>
      <BreadcrumbList>
        {items.map((item, idx) => (
          <React.Fragment key={item.href + idx}>
            {idx > 0 && <BreadcrumbSeparator />}
            <BreadcrumbItem>
              {item.isLast ? (
                <BreadcrumbPage className="truncate max-w-40 sm:max-w-60">
                  {item.title}
                </BreadcrumbPage>
              ) : (
                <BreadcrumbLink asChild>
                  <Link href={item.href}>{item.title}</Link>
                </BreadcrumbLink>
              )}
            </BreadcrumbItem>
          </React.Fragment>
        ))}
      </BreadcrumbList>
    </Breadcrumb>
  );
}

function DesktopSidebarNav({
  collapsed,
  onNavigate,
}: {
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();

  return (
    <nav
      className={cn(
        'flex-1 overflow-y-auto py-3',
        collapsed ? 'space-y-1 px-2' : 'space-y-5 px-2.5'
      )}
      aria-label="Main navigation"
    >
      {SIDEBAR_NAV_GROUPS.map(group => (
        <div key={group.id} className="space-y-1">
          {group.label && !collapsed && (
            <p className="px-3 pb-0.5 text-xs font-medium text-neutral-500 dark:text-neutral-400">
              {group.label}
            </p>
          )}
          <div className="space-y-0.5">
            {group.items.map(item => {
              const Icon = item.icon;
              const active = isNavActive(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onNavigate}
                  aria-label={item.label}
                  title={collapsed ? item.label : undefined}
                  className={cn(
                    'flex items-center rounded-lg py-2 text-[15px] font-medium transition-colors',
                    collapsed ? 'justify-center px-0' : 'gap-2.5 px-3',
                    active
                      ? 'bg-sidebar-accent font-semibold text-sidebar-accent-foreground'
                      : 'text-neutral-600 dark:text-neutral-300 hover:bg-sidebar-accent/70 hover:text-sidebar-accent-foreground'
                  )}
                >
                  <Icon className="h-4.5 w-4.5 shrink-0" />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );
}

function MobileDrawerNav({ user, onNavigate }: { user?: User | null; onNavigate: () => void }) {
  return (
    <aside
      aria-label="Mobile sidebar"
      className="fixed inset-0 z-40 flex flex-col bg-sidebar text-sidebar-foreground lg:hidden"
    >
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-sidebar-border px-4">
        <Link
          href="/dashboard"
          onClick={onNavigate}
          className="font-cursive text-2xl font-bold leading-none text-foreground"
        >
          Moodboard
        </Link>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={onNavigate}
          aria-label="Close sidebar"
          title="Close sidebar"
          className="text-muted-foreground hover:text-foreground"
        >
          <PanelLeft className="h-4 w-4" />
        </Button>
      </div>

      <DesktopSidebarNav collapsed={false} onNavigate={onNavigate} />

      <div className="shrink-0 border-t border-sidebar-border p-2.5">
        <SidebarUser user={user} onNavigate={onNavigate} dropdownSide="top" />
      </div>
    </aside>
  );
}

function MobileBottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Mobile navigation"
      className="shrink-0 grid min-h-16 grid-cols-5 border-t border-border bg-background/95 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-md lg:hidden"
    >
      {MOBILE_BOTTOM_NAV.map(item => {
        const Icon = item.icon;
        const active = isNavActive(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              'flex flex-col items-center justify-center gap-1 py-0.5 text-[11px] font-medium leading-tight transition-colors',
              active ? 'text-foreground' : 'text-muted-foreground'
            )}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span className="truncate max-w-full px-1 leading-tight">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

function NavbarFavoritesButton({ active = false }: { active?: boolean }) {
  return (
    <Button variant={active ? 'default' : 'outline'} size="icon-sm" asChild className="shrink-0">
      <Link
        href="/favorites"
        aria-label="Favorites"
        title="Favorites"
        aria-current={active ? 'page' : undefined}
      >
        <Heart className={cn('h-4 w-4', active && 'fill-current')} aria-hidden="true" />
      </Link>
    </Button>
  );
}

function ActiveNavbarFavoritesButton() {
  const pathname = usePathname();
  return <NavbarFavoritesButton active={isNavActive(pathname, '/favorites')} />;
}

export function AppShell({ user, children }: { user?: User | null; children: React.ReactNode }) {
  const { collections, projects } = useVaultActions();
  const mobileMenuOpen = useUIStore(s => s.mobileMenuOpen);
  const setMobileMenuOpen = useUIStore(s => s.setMobileMenuOpen);
  const sidebarCollapsed = useUIStore(s => s.sidebarCollapsed);
  const toggleSidebarCollapsed = useUIStore(s => s.toggleSidebarCollapsed);

  React.useEffect(() => {
    void useUIStore.persist.rehydrate();
  }, []);

  React.useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'b') {
        event.preventDefault();
        toggleSidebarCollapsed();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [toggleSidebarCollapsed]);

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background text-foreground lg:h-auto lg:min-h-dvh lg:flex-row lg:overflow-visible">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 overflow-hidden border-r border-sidebar-border bg-sidebar text-sidebar-foreground z-30 transition-[width] duration-200',
          sidebarCollapsed ? 'lg:w-16' : 'lg:w-60'
        )}
      >
        <div
          className={cn(
            'flex h-14 items-center border-b border-sidebar-border',
            sidebarCollapsed ? 'justify-center px-2' : 'justify-between px-4'
          )}
        >
          {!sidebarCollapsed && (
            <Link
              href="/dashboard"
              className="font-cursive text-2xl font-bold leading-none text-foreground"
            >
              Moodboard
            </Link>
          )}
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={toggleSidebarCollapsed}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={sidebarCollapsed ? 'Expand sidebar (Ctrl+B)' : 'Minimize sidebar (Ctrl+B)'}
            className="text-muted-foreground hover:text-foreground cursor-ew-resize"
          >
            <PanelLeft className="h-4 w-4" />
          </Button>
        </div>

        <React.Suspense fallback={<div className="flex-1 py-3" />}>
          <DesktopSidebarNav collapsed={sidebarCollapsed} />
        </React.Suspense>

        <div className={cn('border-t border-sidebar-border', sidebarCollapsed ? 'p-2' : 'p-2.5')}>
          <SidebarUser user={user} collapsed={sidebarCollapsed} />
        </div>
      </aside>

      {/* Main Content Area */}
      <div
        className={cn(
          'flex min-h-0 flex-1 flex-col min-w-0 transition-[padding] duration-200',
          sidebarCollapsed ? 'lg:pl-16' : 'lg:pl-60'
        )}
      >
        {/* Persistent Navbar with Breadcrumbs, Favorites, and Theme Toggle */}
        <header className="shrink-0 sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-border bg-background/95 px-4 sm:px-6 lg:px-8 backdrop-blur-md">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full text-foreground hover:bg-accent transition-colors lg:hidden cursor-pointer shrink-0"
            >
              <AlignJustify className="h-4 w-4" />
            </button>

            <React.Suspense fallback={<span className="text-sm text-muted-foreground">home</span>}>
              <NavbarBreadcrumbs collections={collections} projects={projects} />
            </React.Suspense>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <React.Suspense fallback={<NavbarFavoritesButton />}>
              <ActiveNavbarFavoritesButton />
            </React.Suspense>
            <ThemeToggle />
          </div>
        </header>

        {/* Mobile Drawer Overlay */}
        {mobileMenuOpen && (
          <React.Suspense fallback={null}>
            <MobileDrawerNav user={user} onNavigate={() => setMobileMenuOpen(false)} />
          </React.Suspense>
        )}

        <main className="flex-1 overflow-y-auto overflow-x-hidden overscroll-y-contain px-4 py-6 sm:px-6 lg:overflow-visible lg:px-8 lg:py-7 lg:pb-10">
          <div className="mx-auto w-full min-w-0 max-w-6xl">{children}</div>
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <React.Suspense fallback={null}>
        <MobileBottomNav />
      </React.Suspense>
    </div>
  );
}
