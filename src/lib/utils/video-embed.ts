import type { SourceType } from '@/types';

export type VideoProvider = 'youtube' | 'tiktok' | 'vimeo' | 'loom' | 'direct';
export type VideoAspect = 'landscape' | 'portrait';

export type PlayableVideo =
  | {
      kind: 'iframe';
      provider: Exclude<VideoProvider, 'direct'>;
      providerLabel: string;
      embedUrl: string;
      aspect: VideoAspect;
    }
  | {
      kind: 'video';
      provider: 'direct';
      providerLabel: string;
      src: string;
      aspect: VideoAspect;
    };

const YOUTUBE_ID_REGEX = /^[A-Za-z0-9_-]{6,20}$/;
const TIKTOK_ID_REGEX = /^\d+$/;
const VIMEO_ID_REGEX = /^\d+$/;
const LOOM_ID_REGEX = /^[A-Za-z0-9]+$/;
const DIRECT_VIDEO_EXT_REGEX = /\.(mp4|webm|mov|m4v|ogv|ogg)$/i;

function extractYouTubePlayable(parsed: URL): PlayableVideo | null {
  const host = parsed.hostname.toLowerCase();
  const segments = parsed.pathname.split('/').filter(Boolean);
  let videoId: string | null = null;
  let aspect: VideoAspect = 'landscape';

  if (host === 'youtu.be') {
    videoId = segments[0] ?? null;
  } else if (segments[0] === 'shorts' || segments[0] === 'live' || segments[0] === 'embed') {
    videoId = segments[1] ?? null;
    if (segments[0] === 'shorts') {
      aspect = 'portrait';
    }
  } else if (parsed.pathname === '/watch' || parsed.searchParams.has('v')) {
    videoId = parsed.searchParams.get('v');
  }

  if (!videoId || !YOUTUBE_ID_REGEX.test(videoId)) return null;

  return {
    kind: 'iframe',
    provider: 'youtube',
    providerLabel: 'YouTube',
    embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0&playsinline=1`,
    aspect,
  };
}

function extractTikTokPlayable(parsed: URL): PlayableVideo | null {
  const segments = parsed.pathname.split('/').filter(Boolean);
  const videoIdx = segments.findIndex(seg => seg.toLowerCase() === 'video');
  const videoId = videoIdx >= 0 ? segments[videoIdx + 1] : null;
  if (!videoId || !TIKTOK_ID_REGEX.test(videoId)) return null;

  return {
    kind: 'iframe',
    provider: 'tiktok',
    providerLabel: 'TikTok',
    embedUrl: `https://www.tiktok.com/player/v1/${videoId}?autoplay=1`,
    aspect: 'portrait',
  };
}

function extractVimeoPlayable(parsed: URL): PlayableVideo | null {
  const segments = parsed.pathname.split('/').filter(Boolean);
  const last = segments[segments.length - 1];
  if (!last || !VIMEO_ID_REGEX.test(last)) return null;

  return {
    kind: 'iframe',
    provider: 'vimeo',
    providerLabel: 'Vimeo',
    embedUrl: `https://player.vimeo.com/video/${last}?autoplay=1`,
    aspect: 'landscape',
  };
}

function extractLoomPlayable(parsed: URL): PlayableVideo | null {
  const segments = parsed.pathname.split('/').filter(Boolean);
  if (segments.length < 2) return null;
  const action = segments[0].toLowerCase();
  const id = segments[1];
  if ((action !== 'share' && action !== 'embed') || !LOOM_ID_REGEX.test(id)) {
    return null;
  }

  return {
    kind: 'iframe',
    provider: 'loom',
    providerLabel: 'Loom',
    embedUrl: `https://www.loom.com/embed/${id}?autoplay=1`,
    aspect: 'landscape',
  };
}

/**
 * Resolves a saved link URL into an in-app playable video configuration.
 * Platforms whose official embeds block inline playback (e.g. Instagram "View more on Instagram")
 * return null so they open natively via the external source link instead.
 */
export function resolvePlayableVideo(
  rawUrl: string,
  _sourceType?: SourceType | null
): PlayableVideo | null {
  void _sourceType;
  if (!rawUrl) return null;

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return null;
  }

  const host = parsed.hostname.toLowerCase();

  if (host === 'youtube.com' || host.endsWith('.youtube.com') || host === 'youtu.be') {
    return extractYouTubePlayable(parsed);
  }

  if (host === 'tiktok.com' || host.endsWith('.tiktok.com')) {
    return extractTikTokPlayable(parsed);
  }

  if (host === 'vimeo.com' || host.endsWith('.vimeo.com')) {
    return extractVimeoPlayable(parsed);
  }

  if (host === 'loom.com' || host.endsWith('.loom.com')) {
    return extractLoomPlayable(parsed);
  }

  if (DIRECT_VIDEO_EXT_REGEX.test(parsed.pathname)) {
    return {
      kind: 'video',
      provider: 'direct',
      providerLabel: 'Video',
      src: parsed.toString(),
      aspect: 'landscape',
    };
  }

  return null;
}

export type VideoPlayAction =
  | {
      mode: 'inline';
      media: PlayableVideo;
    }
  | {
      mode: 'external';
      providerLabel: string;
    };

function isInstagramVideoUrl(parsed: URL, sourceType?: SourceType | null): boolean {
  const host = parsed.hostname.toLowerCase();
  if (
    host !== 'instagram.com' &&
    !host.endsWith('.instagram.com') &&
    host !== 'instagr.am' &&
    !host.endsWith('.instagr.am')
  ) {
    return false;
  }
  const segments = parsed.pathname.split('/').filter(Boolean);
  const kindSegment =
    segments.find(seg => ['reel', 'reels', 'tv', 'p'].includes(seg.toLowerCase()))?.toLowerCase() ??
    null;
  if (kindSegment === 'reel' || kindSegment === 'reels' || kindSegment === 'tv') {
    return true;
  }
  return sourceType === 'video';
}

/**
 * Resolves how a link's Play overlay behaves: in-app player for supported embeds/MP4s,
 * or one-tap external handoff (native app on mobile) for Instagram Reels and other video links.
 */
export function resolveVideoPlayAction(
  rawUrl: string,
  sourceType?: SourceType | null,
  platformLabel?: string
): VideoPlayAction | null {
  const media = resolvePlayableVideo(rawUrl, sourceType);
  if (media) {
    return { mode: 'inline', media };
  }

  if (!rawUrl) return null;

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return null;
  }

  if (isInstagramVideoUrl(parsed, sourceType)) {
    return { mode: 'external', providerLabel: platformLabel || 'Instagram' };
  }

  if (sourceType === 'video') {
    return { mode: 'external', providerLabel: platformLabel || 'source' };
  }

  return null;
}
