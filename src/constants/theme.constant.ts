import { Monitor, Moon, Sun, type LucideIcon } from 'lucide-react';

export interface ThemeOption {
  id: 'light' | 'dark' | 'system';
  label: string;
  icon: LucideIcon;
}

export const THEME_OPTIONS: ThemeOption[] = [
  { id: 'light', label: 'Light', icon: Sun },
  { id: 'dark', label: 'Dark', icon: Moon },
  { id: 'system', label: 'System', icon: Monitor },
];
