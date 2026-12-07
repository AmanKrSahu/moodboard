import type { SourcePlatform, SourceType } from '@/types';

export const PRIVATE_HOST_PATTERNS = [
  /^localhost$/i,
  /^127\./,
  /^10\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^0\.0\.0\.0$/,
  /^::1$/,
  /^\[::1\]$/,
  /\.local$/i,
];

export const INSTAGRAM_SHORTCODE_REGEX = /^[A-Za-z0-9_-]{5,64}$/;

export interface SourceTypeOption {
  id: SourceType;
  label: string;
  shortLabel: string;
  description: string;
}

export const SOURCE_TYPE_OPTIONS: SourceTypeOption[] = [
  {
    id: 'video',
    label: 'Reels & Video',
    shortLabel: 'Video',
    description: 'IG Reels, YouTube, TikTok',
  },
  {
    id: 'post',
    label: 'Social Posts',
    shortLabel: 'Post',
    description: 'IG posts, X, LinkedIn',
  },
  {
    id: 'reading',
    label: 'Reading Material',
    shortLabel: 'Reading',
    description: 'Medium, Substack, articles',
  },
];

export const PLATFORM_LABELS: Record<SourcePlatform, string> = {
  instagram: 'Instagram',
  youtube: 'YouTube',
  tiktok: 'TikTok',
  x: 'X / Twitter',
  linkedin: 'LinkedIn',
  threads: 'Threads',
  medium: 'Medium',
  substack: 'Substack',
  web: 'Web Article',
};

export const UNIVERSAL_TRACKING_PARAMS = new Set([
  'fbclid',
  'gclid',
  'dclid',
  'msclkid',
  'mc_cid',
  'mc_eid',
  'igsh',
  'igshid',
  'ref_src',
]);
