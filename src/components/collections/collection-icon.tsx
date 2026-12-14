import * as React from 'react';
import { LibraryBig, icons, type LucideIcon } from 'lucide-react';

export const LUCIDE_ICON_NAMES = Object.keys(icons).sort((a, b) => a.localeCompare(b));

export const FEATURED_COLLECTION_ICONS = [
  'LibraryBig',
  'FolderBookmark',
  'Folder',
  'Cpu',
  'Atom',
  'BookOpen',
  'Compass',
  'Lightbulb',
  'Zap',
  'Dumbbell',
  'Inbox',
  'Code',
  'Sparkles',
  'Camera',
  'Music',
  'Palette',
  'Briefcase',
  'Heart',
  'Utensils',
  'Globe',
  'Rocket',
  'Brain',
  'Film',
  'Bookmark',
  'Flame',
  'Layers',
  'GraduationCap',
  'Plane',
  'ShoppingBag',
] as const;

function toPascalCase(value: string): string {
  return value
    .trim()
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map(part => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');
}

export function resolveLucideIcon(name: string | null | undefined): LucideIcon {
  if (!name) return LibraryBig;
  const trimmed = name.trim();
  if (!trimmed) return LibraryBig;

  if (Object.prototype.hasOwnProperty.call(icons, trimmed)) {
    return icons[trimmed as keyof typeof icons];
  }

  const pascal = toPascalCase(trimmed);
  if (Object.prototype.hasOwnProperty.call(icons, pascal)) {
    return icons[pascal as keyof typeof icons];
  }

  return LibraryBig;
}

export function normalizeLucideIconName(name: string | null | undefined): string {
  if (!name) return 'LibraryBig';
  const trimmed = name.trim();
  if (!trimmed) return 'LibraryBig';
  if (Object.prototype.hasOwnProperty.call(icons, trimmed)) return trimmed;
  const pascal = toPascalCase(trimmed);
  if (Object.prototype.hasOwnProperty.call(icons, pascal)) return pascal;
  return 'LibraryBig';
}

export function CollectionIcon({
  name,
  className = 'h-4 w-4',
  style,
}: {
  name: string | null | undefined;
  className?: string;
  style?: React.CSSProperties;
}) {
  const iconComponent = resolveLucideIcon(name);
  return React.createElement(iconComponent, {
    className,
    style,
    'aria-hidden': true,
  });
}
