import {
  Bookmark,
  Cog,
  FolderBookmark,
  Heart,
  Home,
  LayoutDashboard,
  LibraryBig,
  ListTodo,
  Palette,
  type LucideIcon,
} from 'lucide-react';

export const DEFAULT_AVATAR_URL = '/images/avatar/default.jpg';

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

export interface SidebarUserMenuItem {
  title: string;
  url?: string;
  icon: LucideIcon;
  type?: 'link' | 'theme';
}

export interface SidebarUserSection {
  id: string;
  items: SidebarUserMenuItem[];
}

export interface NavGroup {
  id: string;
  label?: string;
  items: NavItem[];
}

export const SIDEBAR_NAV_GROUPS: NavGroup[] = [
  {
    id: 'home',
    label: 'Home',
    items: [{ href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard }],
  },
  {
    id: 'workspace',
    label: 'Workspace',
    items: [
      { href: '/collections', label: 'Collections', icon: LibraryBig },
      { href: '/library', label: 'Library', icon: Bookmark },
      { href: '/projects', label: 'Projects', icon: FolderBookmark },
      { href: '/tasks', label: 'Tasks', icon: ListTodo },
    ],
  },
  {
    id: 'account',
    label: 'Account',
    items: [{ href: '/settings', label: 'Settings', icon: Cog }],
  },
];

export const PRIMARY_NAV: NavItem[] = SIDEBAR_NAV_GROUPS.flatMap(group => group.items);

export const MOBILE_BOTTOM_NAV: NavItem[] = [
  { href: '/dashboard', label: 'Home', icon: Home },
  { href: '/collections', label: 'Collections', icon: LibraryBig },
  { href: '/library', label: 'Library', icon: Bookmark },
  { href: '/tasks', label: 'Tasks', icon: ListTodo },
  { href: '/favorites', label: 'Favorites', icon: Heart },
];

export const SIDEBAR_USER_SECTIONS: SidebarUserSection[] = [
  {
    id: 'workspace',
    items: [
      { title: 'Favorites', url: '/favorites', icon: Heart },
      { title: 'Tasks', url: '/tasks', icon: ListTodo },
      { title: 'Theme', icon: Palette, type: 'theme' },
    ],
  },
  {
    id: 'account',
    items: [{ title: 'Settings', url: '/settings', icon: Cog }],
  },
];
