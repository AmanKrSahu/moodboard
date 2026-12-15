import { PRIVATE_HOST_PATTERNS } from '@/constants/sources.constant';
import { normalizeSourceUrl, validateSafeImageUrl } from '@/lib/utils/source';

export interface LinkMetadataPreview {
  title: string | null;
  description: string | null;
  thumbnailUrl: string | null;
}

export function isPublicHostname(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase();
    if (!host.includes('.') || PRIVATE_HOST_PATTERNS.some(p => p.test(host))) {
      return false;
    }
    if (
      host === '0.0.0.0' ||
      host.startsWith('169.254.') ||
      /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(host) ||
      host.startsWith('[')
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&#(\d+);/g, (_m, dec) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&(amp|lt|gt|quot|apos|#39|nbsp);/gi, (_m, entity: string) => {
      switch (entity.toLowerCase()) {
        case 'amp':
          return '&';
        case 'lt':
          return '<';
        case 'gt':
          return '>';
        case 'quot':
          return '"';
        case 'apos':
        case '#39':
          return "'";
        case 'nbsp':
          return ' ';
        default:
          return '';
      }
    });
}

function cleanText(raw: string | null | undefined, maxLen: number): string | null {
  if (!raw) return null;
  const decoded = decodeHtmlEntities(raw).replace(/\s+/g, ' ').trim();
  if (!decoded) return null;
  return decoded.length > maxLen ? `${decoded.slice(0, maxLen - 1).trimEnd()}…` : decoded;
}

function parseMetaTagMap(html: string): Map<string, string> {
  const map = new Map<string, string>();
  const metaRegex = /<meta\b([^>]*?)>/gi;
  let match: RegExpExecArray | null;

  while ((match = metaRegex.exec(html)) !== null) {
    const attrs = match[1];
    const keyMatch = /\b(?:property|name)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(attrs);
    const valMatch = /\bcontent\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(attrs);
    const key = (keyMatch?.[1] ?? keyMatch?.[2] ?? keyMatch?.[3] ?? '').trim().toLowerCase();
    const val = (valMatch?.[1] ?? valMatch?.[2] ?? valMatch?.[3] ?? '').trim();
    if (key && val && !map.has(key)) {
      map.set(key, val);
    }
  }

  return map;
}

function resolveSafeThumbnail(rawImage: string | undefined, baseUrl: string): string | null {
  if (!rawImage) return null;
  try {
    const resolved = new URL(decodeHtmlEntities(rawImage.trim()), baseUrl).toString();
    const check = validateSafeImageUrl(resolved);
    return check.valid ? check.url : null;
  } catch {
    return null;
  }
}

async function fetchOEmbedPreview(
  normalizedUrl: string,
  platform: string
): Promise<LinkMetadataPreview | null> {
  let endpoint: string | null = null;
  if (platform === 'youtube') {
    endpoint = `https://www.youtube.com/oembed?url=${encodeURIComponent(normalizedUrl)}&format=json`;
  } else if (platform === 'tiktok') {
    endpoint = `https://www.tiktok.com/oembed?url=${encodeURIComponent(normalizedUrl)}`;
  }

  if (!endpoint) return null;

  try {
    const res = await fetch(endpoint, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(4500),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      title?: string;
      author_name?: string;
      thumbnail_url?: string;
    };
    const title = cleanText(json.title, 180);
    const thumbnailUrl = resolveSafeThumbnail(json.thumbnail_url, normalizedUrl);
    if (!title && !thumbnailUrl) return null;
    return {
      title,
      description: cleanText(json.author_name ? `By ${json.author_name}` : null, 500),
      thumbnailUrl,
    };
  } catch {
    return null;
  }
}

async function readLimitedHtml(res: Response, maxBytes = 524288): Promise<string> {
  if (!res.body) {
    return (await res.text()).slice(0, maxBytes);
  }
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  while (total < maxBytes) {
    const { done, value } = await reader.read();
    if (done || !value) break;
    chunks.push(value);
    total += value.byteLength;
    const combined = Buffer.concat(chunks).toString('utf8');
    if (combined.includes('</head>')) {
      void reader.cancel().catch(() => {});
      return combined;
    }
  }

  void reader.cancel().catch(() => {});
  return Buffer.concat(chunks).toString('utf8');
}

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
]);

export interface SafeImagePayload {
  body: ArrayBuffer;
  contentType: string;
}

export function createThumbnailImageResponse(payload: SafeImagePayload): Response {
  return new Response(payload.body, {
    status: 200,
    headers: {
      'Content-Type': payload.contentType,
      'Cache-Control': 'private, max-age=3600, stale-while-revalidate=86400',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

/**
 * Fetches an external raster image server-side with SSRF, redirect, MIME, and size guards.
 */
export async function fetchSafeThumbnailImage(rawUrl: string): Promise<SafeImagePayload | null> {
  const initialCheck = validateSafeImageUrl(rawUrl);
  if (!initialCheck.valid || !initialCheck.url || !isPublicHostname(initialCheck.url)) {
    return null;
  }

  let currentUrl: string = initialCheck.url;
  try {
    let res: Response | null = null;
    for (let hop = 0; hop < 4; hop++) {
      res = await fetch(currentUrl, {
        method: 'GET',
        redirect: 'manual',
        headers: {
          Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        },
        signal: AbortSignal.timeout(6000),
      });

      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get('location');
        if (!location) return null;
        const nextUrl = new URL(location, currentUrl).toString();
        const nextCheck = validateSafeImageUrl(nextUrl);
        if (!nextCheck.valid || !nextCheck.url || !isPublicHostname(nextCheck.url)) {
          return null;
        }
        currentUrl = nextCheck.url;
        continue;
      }
      break;
    }

    if (!res || !res.ok) return null;

    const rawType = res.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase() ?? '';
    if (!ALLOWED_IMAGE_TYPES.has(rawType)) {
      return null;
    }

    const declaredLen = Number(res.headers.get('content-length') ?? '0');
    if (Number.isFinite(declaredLen) && declaredLen > MAX_IMAGE_BYTES) {
      return null;
    }

    const buf = await res.arrayBuffer();
    if (buf.byteLength === 0 || buf.byteLength > MAX_IMAGE_BYTES) {
      return null;
    }

    return { body: buf, contentType: rawType };
  } catch {
    return null;
  }
}

async function fetchHtmlMetadataPreview(
  targetUrl: string,
  userAgent: string,
  oembed: LinkMetadataPreview | null
): Promise<LinkMetadataPreview | null> {
  try {
    const res = await fetch(targetUrl, {
      method: 'GET',
      redirect: 'follow',
      headers: {
        Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
        'User-Agent': userAgent,
      },
      signal: AbortSignal.timeout(5000),
    });

    const finalUrl = res.url || targetUrl;
    if (!res.ok || !isPublicHostname(finalUrl)) {
      return null;
    }

    const contentType = res.headers.get('content-type')?.toLowerCase() ?? '';
    if (!contentType.includes('text/html') && !contentType.includes('application/xhtml+xml')) {
      return null;
    }

    const html = await readLimitedHtml(res);
    const meta = parseMetaTagMap(html);
    const titleTagMatch = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);

    const title =
      oembed?.title ??
      cleanText(meta.get('og:title') ?? meta.get('twitter:title') ?? titleTagMatch?.[1], 180);

    const description =
      cleanText(
        meta.get('og:description') ?? meta.get('twitter:description') ?? meta.get('description'),
        500
      ) ??
      oembed?.description ??
      null;

    const thumbnailUrl =
      oembed?.thumbnailUrl ??
      resolveSafeThumbnail(
        meta.get('og:image:secure_url') ??
          meta.get('og:image') ??
          meta.get('twitter:image') ??
          meta.get('twitter:image:src'),
        finalUrl
      );

    return { title, description, thumbnailUrl };
  } catch {
    return null;
  }
}

/**
 * Fetches title, description, and thumbnail URL from a public URL using oEmbed and OpenGraph tags.
 */
export async function fetchLinkMetadataPreview(rawUrl: string): Promise<LinkMetadataPreview> {
  const normalized = normalizeSourceUrl(rawUrl);
  if (!normalized.valid || !isPublicHostname(normalized.normalizedUrl)) {
    return { title: null, description: null, thumbnailUrl: null };
  }

  const oembed = await fetchOEmbedPreview(normalized.normalizedUrl, normalized.platform);
  if (oembed && oembed.title && oembed.thumbnailUrl) {
    return oembed;
  }

  const primary = await fetchHtmlMetadataPreview(
    normalized.normalizedUrl,
    'Mozilla/5.0 (compatible; MoodboardBot/1.0)',
    oembed
  );

  if (primary?.thumbnailUrl || normalized.platform !== 'instagram') {
    return primary ?? oembed ?? { title: null, description: null, thumbnailUrl: null };
  }

  // Instagram frequently serves OpenGraph tags cleanly to social crawler user agents
  const igFallback = await fetchHtmlMetadataPreview(
    normalized.normalizedUrl,
    'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
    oembed
  );

  if (igFallback) {
    return {
      title: igFallback.title ?? primary?.title ?? null,
      description: igFallback.description ?? primary?.description ?? null,
      thumbnailUrl: igFallback.thumbnailUrl ?? primary?.thumbnailUrl ?? null,
    };
  }

  return primary ?? oembed ?? { title: null, description: null, thumbnailUrl: null };
}
