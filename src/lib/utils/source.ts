import {
  INSTAGRAM_SHORTCODE_REGEX,
  PLATFORM_LABELS,
  PRIVATE_HOST_PATTERNS,
  SOURCE_TYPE_OPTIONS,
  UNIVERSAL_TRACKING_PARAMS,
} from '@/constants/sources.constant';
import type { Source, SourcePlatform, SourceType } from '@/types';

export type NormalizedSourceResult =
  | {
      valid: true;
      normalizedUrl: string;
      platform: SourcePlatform;
      sourceType: SourceType;
      kindLabel: string;
    }
  | {
      valid: false;
      error: string;
    };

function stripTrackingParams(url: URL, extraParams: string[] = []): void {
  const toDelete: string[] = [];
  const extraSet = new Set(extraParams);
  url.searchParams.forEach((_val, key) => {
    const lower = key.toLowerCase();
    if (lower.startsWith('utm_') || UNIVERSAL_TRACKING_PARAMS.has(lower) || extraSet.has(lower)) {
      toDelete.push(key);
    }
  });
  for (const key of toDelete) {
    url.searchParams.delete(key);
  }
}

function classifyInstagram(parsed: URL): {
  normalizedUrl: string;
  sourceType: SourceType;
  kindLabel: string;
} {
  const segments = parsed.pathname.split('/').filter(Boolean);
  let kindSegment: string | undefined;
  let shortcode: string | undefined;

  if (segments.length >= 2 && ['reel', 'reels', 'p', 'tv'].includes(segments[0].toLowerCase())) {
    kindSegment = segments[0].toLowerCase();
    shortcode = segments[1];
  } else if (
    segments.length >= 3 &&
    ['reel', 'reels', 'p', 'tv'].includes(segments[1].toLowerCase())
  ) {
    kindSegment = segments[1].toLowerCase();
    shortcode = segments[2];
  }

  if (kindSegment && shortcode && INSTAGRAM_SHORTCODE_REGEX.test(shortcode)) {
    const canonicalSegment = kindSegment === 'reels' ? 'reel' : kindSegment;
    const isPost = canonicalSegment === 'p';
    return {
      normalizedUrl: `https://www.instagram.com/${canonicalSegment}/${shortcode}/`,
      sourceType: isPost ? 'post' : 'video',
      kindLabel: isPost ? 'Instagram Post' : 'Instagram Reel',
    };
  }

  stripTrackingParams(parsed);
  return {
    normalizedUrl: parsed.toString(),
    sourceType: 'post',
    kindLabel: 'Instagram',
  };
}

/**
 * Validates and classifies any external URL across supported video, post, and reading sources.
 */
export function normalizeSourceUrl(rawInput: string): NormalizedSourceResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { valid: false, error: 'Link URL is required.' };
  }

  let candidate = trimmed;
  if (!/^[a-zA-Z][a-zA-Z\d+\-.]*:\/\//.test(candidate)) {
    candidate = `https://${candidate}`;
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return { valid: false, error: 'Please enter a valid URL.' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return {
      valid: false,
      error: 'URL must start with https:// or http://.',
    };
  }

  const host = parsed.hostname.toLowerCase();
  if (!host.includes('.') || PRIVATE_HOST_PATTERNS.some(pattern => pattern.test(host))) {
    return {
      valid: false,
      error: 'Please enter a public web URL.',
    };
  }

  // 1. Instagram (Reels / Videos & Posts / Carousels)
  if (
    host === 'instagram.com' ||
    host.endsWith('.instagram.com') ||
    host === 'instagr.am' ||
    host.endsWith('.instagr.am')
  ) {
    const ig = classifyInstagram(parsed);
    return {
      valid: true,
      normalizedUrl: ig.normalizedUrl,
      platform: 'instagram',
      sourceType: ig.sourceType,
      kindLabel: ig.kindLabel,
    };
  }

  // 2. YouTube (Videos & Shorts)
  if (host === 'youtube.com' || host.endsWith('.youtube.com') || host === 'youtu.be') {
    stripTrackingParams(parsed, ['si', 'pp', 'feature', 'ab_channel']);
    const isShort = parsed.pathname.toLowerCase().startsWith('/shorts/');
    return {
      valid: true,
      normalizedUrl: parsed.toString(),
      platform: 'youtube',
      sourceType: 'video',
      kindLabel: isShort ? 'YouTube Short' : 'YouTube Video',
    };
  }

  // 3. TikTok
  if (host === 'tiktok.com' || host.endsWith('.tiktok.com')) {
    stripTrackingParams(parsed, ['is_from_webapp', 'sender_device', 'sender_web_id', '_r', '_t']);
    return {
      valid: true,
      normalizedUrl: parsed.toString(),
      platform: 'tiktok',
      sourceType: 'video',
      kindLabel: 'TikTok',
    };
  }

  // 4. X / Twitter
  if (
    host === 'x.com' ||
    host.endsWith('.x.com') ||
    host === 'twitter.com' ||
    host.endsWith('.twitter.com')
  ) {
    stripTrackingParams(parsed, ['s', 't']);
    return {
      valid: true,
      normalizedUrl: parsed.toString(),
      platform: 'x',
      sourceType: 'post',
      kindLabel: 'X Post',
    };
  }

  // 5. LinkedIn
  if (host === 'linkedin.com' || host.endsWith('.linkedin.com') || host === 'lnkd.in') {
    stripTrackingParams(parsed, ['trk', 'rcm', 'lipi', 'licu']);
    const isArticle = parsed.pathname.toLowerCase().startsWith('/pulse/');
    return {
      valid: true,
      normalizedUrl: parsed.toString(),
      platform: 'linkedin',
      sourceType: isArticle ? 'reading' : 'post',
      kindLabel: isArticle ? 'LinkedIn Article' : 'LinkedIn Post',
    };
  }

  // 6. Threads
  if (
    host === 'threads.net' ||
    host.endsWith('.threads.net') ||
    host === 'threads.com' ||
    host.endsWith('.threads.com')
  ) {
    stripTrackingParams(parsed);
    return {
      valid: true,
      normalizedUrl: parsed.toString(),
      platform: 'threads',
      sourceType: 'post',
      kindLabel: 'Threads',
    };
  }

  // 7. Medium
  if (host === 'medium.com' || host.endsWith('.medium.com')) {
    stripTrackingParams(parsed, ['source']);
    return {
      valid: true,
      normalizedUrl: parsed.toString(),
      platform: 'medium',
      sourceType: 'reading',
      kindLabel: 'Medium',
    };
  }

  // 8. Substack
  if (host === 'substack.com' || host.endsWith('.substack.com')) {
    stripTrackingParams(parsed, ['publication_id', 'post_id', 'isFreemail', 'r', 'triedRedirect']);
    return {
      valid: true,
      normalizedUrl: parsed.toString(),
      platform: 'substack',
      sourceType: 'reading',
      kindLabel: 'Substack',
    };
  }

  // 9. Generic web reading material
  stripTrackingParams(parsed);
  return {
    valid: true,
    normalizedUrl: parsed.toString(),
    platform: 'web',
    sourceType: 'reading',
    kindLabel: host.replace(/^www\./, ''),
  };
}

/**
 * Formats a clean readable fallback title when no custom title is saved.
 */
export function getLinkDisplayTitle(title: string | null | undefined, rawUrl: string): string {
  if (title && title.trim().length > 0) {
    return title.trim();
  }

  const classified = normalizeSourceUrl(rawUrl);
  if (!classified.valid) {
    return 'Saved Link';
  }

  try {
    const parsed = new URL(classified.normalizedUrl);
    const segments = parsed.pathname.split('/').filter(Boolean);

    if (classified.platform === 'instagram') {
      const codeIdx = segments.findIndex(s => ['reel', 'p', 'tv'].includes(s.toLowerCase()));
      const code = codeIdx >= 0 ? segments[codeIdx + 1] : undefined;
      return code ? `${classified.kindLabel} (${code.slice(0, 8)})` : classified.kindLabel;
    }

    if (classified.platform === 'youtube') {
      const v = parsed.searchParams.get('v');
      if (v) return `YouTube Video (${v.slice(0, 8)})`;
      if (segments[0] === 'shorts' && segments[1]) {
        return `YouTube Short (${segments[1].slice(0, 8)})`;
      }
      if (parsed.hostname.toLowerCase() === 'youtu.be' && segments[0]) {
        return `YouTube Video (${segments[0].slice(0, 8)})`;
      }
      return 'YouTube Video';
    }

    if (classified.platform === 'x' && segments[0]) {
      const handle = segments[0].startsWith('@') ? segments[0] : `@${segments[0]}`;
      return `X Post (${handle})`;
    }

    if (classified.platform === 'tiktok' && segments[0]?.startsWith('@')) {
      return `TikTok (${segments[0]})`;
    }

    if (segments.length > 0) {
      const lastSlug = decodeURIComponent(segments[segments.length - 1])
        .replace(/-[a-f0-9]{8,}$/i, '')
        .replace(/[-_]+/g, ' ')
        .trim();
      if (lastSlug.length >= 4 && lastSlug.length <= 64) {
        const prettySlug = lastSlug.charAt(0).toUpperCase() + lastSlug.slice(1);
        return classified.platform === 'web'
          ? prettySlug
          : `${PLATFORM_LABELS[classified.platform]}: ${prettySlug}`;
      }
    }

    return classified.kindLabel;
  } catch {
    return classified.kindLabel;
  }
}

export function getPlatformLabel(platform: string | null | undefined, url?: string): string {
  if (platform && platform !== 'web' && platform in PLATFORM_LABELS) {
    return PLATFORM_LABELS[platform as SourcePlatform];
  }
  if (url) {
    try {
      return new URL(url).hostname.replace(/^www\./, '');
    } catch {
      // fall through
    }
  }
  return PLATFORM_LABELS.web;
}

export function getSourceTypeLabel(sourceType: SourceType): string {
  return SOURCE_TYPE_OPTIONS.find(opt => opt.id === sourceType)?.shortLabel ?? 'Link';
}

/**
 * Validates an optional external thumbnail URL, restricting to safe HTTP/HTTPS public origins.
 */
export function validateSafeImageUrl(
  rawUrl: string | null | undefined
): { valid: true; url: string | null } | { valid: false; error: string } {
  if (!rawUrl || rawUrl.trim() === '') {
    return { valid: true, url: null };
  }

  const trimmed = rawUrl.trim();
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, error: 'Thumbnail URL must be a valid URL.' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return {
      valid: false,
      error: 'Thumbnail URL must start with https:// or http://.',
    };
  }

  const host = parsed.hostname.toLowerCase();
  if (PRIVATE_HOST_PATTERNS.some(pattern => pattern.test(host))) {
    return {
      valid: false,
      error: 'Thumbnail URL must point to a public image host.',
    };
  }

  return { valid: true, url: parsed.toString() };
}

/**
 * Matches a URL against a user's configured sources by domain/path patterns,
 * falling back to a source matching the auto-detected category.
 */
export function matchSourceForUrl(rawUrl: string, sources: Source[]): Source | undefined {
  if (sources.length === 0) return undefined;
  const check = normalizeSourceUrl(rawUrl);
  if (!check.valid) return undefined;

  let normalizedHostPath = '';
  try {
    const parsed = new URL(check.normalizedUrl);
    normalizedHostPath = `${parsed.hostname.toLowerCase().replace(/^www\./, '')}${parsed.pathname.toLowerCase()}`;
  } catch {
    return undefined;
  }

  let bestMatch: { source: Source; score: number } | null = null;
  for (const src of sources) {
    if (!src.domains) continue;
    const patterns = src.domains
      .split(',')
      .map(d =>
        d
          .trim()
          .toLowerCase()
          .replace(/^https?:\/\//, '')
          .replace(/^www\./, '')
      )
      .filter(Boolean);

    for (const pattern of patterns) {
      const hostMatches =
        normalizedHostPath === pattern ||
        normalizedHostPath.startsWith(`${pattern}/`) ||
        normalizedHostPath.startsWith(pattern) ||
        normalizedHostPath.includes(`.${pattern}`);
      if (hostMatches) {
        const score = pattern.length;
        if (!bestMatch || score > bestMatch.score) {
          bestMatch = { source: src, score };
        }
      }
    }
  }

  if (bestMatch) {
    return bestMatch.source;
  }

  return sources.find(src => !src.domains || src.domains.trim() === '');
}

export interface ParsedSocialDetails {
  likes: string | null;
  comments: string | null;
  author: string | null;
  postedAt: string | null;
  caption: string | null;
}

const SOCIAL_DESC_REGEX =
  /^([\d.,]+[KMB]?)\s+likes?,\s*([\d.,]+[KMB]?)\s+comments?\s*-\s*([^\s:]+)(?:\s+on\s+([^:]+?))?(?::\s*([\s\S]+))?$/i;

/**
 * Extracts engagement stats, creator handle, post date, and caption from OpenGraph descriptions
 * (e.g. Instagram's "172K likes, 2,256 comments - creator on Dec 6, 2026: ...").
 */
export function parseSocialDescription(raw: string | null | undefined): ParsedSocialDetails | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const match = SOCIAL_DESC_REGEX.exec(trimmed);
  if (!match) return null;

  const likes = match[1]?.trim() || null;
  const comments = match[2]?.trim() || null;
  const rawAuthor = match[3]?.trim().replace(/^@/, '') || null;
  const postedAt = match[4]?.trim().replace(/\.$/, '') || null;
  let caption = match[5]?.trim() || null;

  if (caption) {
    caption = caption.replace(/\.$/, '').trim();
    if (
      (caption.startsWith('"') && caption.endsWith('"')) ||
      (caption.startsWith('“') && caption.endsWith('”'))
    ) {
      caption = caption.slice(1, -1).trim();
    }
    if (!caption) caption = null;
  }

  return {
    likes,
    comments,
    author: rawAuthor ? `@${rawAuthor}` : null,
    postedAt,
    caption,
  };
}
