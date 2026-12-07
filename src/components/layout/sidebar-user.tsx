'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import { ChevronsUpDown, LogOut } from 'lucide-react';
import { toast } from '@/components/ui/toast';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  DEFAULT_AVATAR_URL,
  SIDEBAR_USER_SECTIONS,
  type SidebarUserSection,
} from '@/constants/navigation.constant';
import { THEME_OPTIONS } from '@/constants/theme.constant';
import { signOut, useSession } from '@/lib/auth/auth-client';
import { cn } from '@/lib/utils';
import type { User } from '@/types';

export function SidebarUser({
  user,
  sections = SIDEBAR_USER_SECTIONS,
  collapsed = false,
  dropdownSide = 'right',
  onNavigate,
}: {
  user?: User | null;
  sections?: SidebarUserSection[];
  collapsed?: boolean;
  dropdownSide?: 'right' | 'top' | 'bottom' | 'left';
  onNavigate?: () => void;
}) {
  const router = useRouter();
  const { data: session } = useSession();
  const { theme, setTheme } = useTheme();
  const [isSigningOut, setIsSigningOut] = React.useState(false);

  const activeEmail = session?.user?.email || user?.email || '';
  const activeImage = session?.user?.image || user?.image || DEFAULT_AVATAR_URL;
  const displayName = session?.user?.name || user?.name || activeEmail.split('@')[0] || 'Account';
  const nameParts = displayName.trim().split(/\s+/).filter(Boolean);
  const fallbackInitial =
    nameParts.length >= 2
      ? `${nameParts[0].charAt(0)}${nameParts[nameParts.length - 1].charAt(0)}`.toUpperCase()
      : displayName.charAt(0).toUpperCase();

  const handleLogout = async () => {
    onNavigate?.();
    setIsSigningOut(true);
    try {
      await signOut();
      router.push('/login');
      router.refresh();
    } catch {
      toast.error('Failed to sign out. Please try again.');
    } finally {
      setIsSigningOut(false);
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          title={collapsed ? `${displayName} (${activeEmail})` : undefined}
          className={cn(
            'flex w-full appearance-none items-center overflow-hidden rounded-xl border-0 bg-transparent py-2 text-left outline-none transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer',
            collapsed ? 'justify-center px-0' : 'gap-2.5 px-2'
          )}
        >
          <Avatar className="h-8 w-8">
            <AvatarImage src={activeImage} alt={displayName} />
            <AvatarFallback>{fallbackInitial}</AvatarFallback>
          </Avatar>
          {!collapsed && (
            <>
              <div className="grid flex-1 min-w-0 text-sm leading-tight">
                <span className="truncate font-semibold text-foreground">{displayName}</span>
                <span className="truncate text-xs text-muted-foreground">{activeEmail}</span>
              </div>
              <ChevronsUpDown className="h-4 w-4 shrink-0 text-neutral-500" />
            </>
          )}
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        className="w-60 rounded-xl"
        side={dropdownSide}
        align="end"
        sideOffset={8}
      >
        <DropdownMenuGroup>
          <DropdownMenuLabel className="p-0 font-normal">
            <div className="flex items-center gap-2.5 px-2 py-2 text-left">
              <Avatar className="h-8 w-8">
                <AvatarImage src={activeImage} alt={displayName} />
                <AvatarFallback>{fallbackInitial}</AvatarFallback>
              </Avatar>
              <div className="grid flex-1 min-w-0 text-sm leading-tight">
                <span className="truncate font-semibold text-foreground">{displayName}</span>
                <span className="truncate text-xs text-muted-foreground">{activeEmail}</span>
              </div>
            </div>
          </DropdownMenuLabel>
        </DropdownMenuGroup>

        {sections.map(section => (
          <React.Fragment key={section.id}>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              {section.items.map(item => {
                const Icon = item.icon;
                if (item.type === 'theme') {
                  return (
                    <DropdownMenuSub key={item.title}>
                      <DropdownMenuSubTrigger>
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="flex items-center gap-1">
                          <span>{item.title}:</span>
                          <span className="capitalize text-muted-foreground">
                            {theme ?? 'system'}
                          </span>
                        </span>
                      </DropdownMenuSubTrigger>
                      <DropdownMenuSubContent>
                        {THEME_OPTIONS.map(opt => (
                          <DropdownMenuItem
                            key={opt.id}
                            onSelect={() => setTheme(opt.id)}
                            className={theme === opt.id ? 'font-semibold' : ''}
                          >
                            <opt.icon className="h-4 w-4" />
                            {opt.label}
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuSubContent>
                    </DropdownMenuSub>
                  );
                }

                return (
                  <DropdownMenuItem
                    key={item.title}
                    onSelect={() => {
                      onNavigate?.();
                      if (item.url) {
                        router.push(item.url);
                      }
                    }}
                  >
                    <Icon className="h-4 w-4" />
                    {item.title}
                  </DropdownMenuItem>
                );
              })}
            </DropdownMenuGroup>
          </React.Fragment>
        ))}

        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={handleLogout}
          disabled={isSigningOut}
          className="text-destructive focus:bg-destructive/10 focus:text-destructive"
        >
          <LogOut className="h-4 w-4 text-destructive" />
          {isSigningOut ? 'Logging out...' : 'Logout'}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
