'use client';

import * as React from 'react';
import { BookOpen, Clapperboard, Globe, MessageSquareText, Play } from 'lucide-react';
import { getPlatformLabel, getSourceTypeLabel } from '@/lib/utils/source';
import type { SourcePlatform, SourceType } from '@/types';
import { cn } from '@/lib/utils';
import { CollectionIcon } from '@/components/collections/collection-icon';

export function SourceTypeIcon({
  sourceType,
  className = 'h-4 w-4',
}: {
  sourceType?: SourceType | null;
  className?: string;
}) {
  if (sourceType === 'video') return <Clapperboard className={className} />;
  if (sourceType === 'post') return <MessageSquareText className={className} />;
  if (sourceType === 'reading') return <BookOpen className={className} />;
  return <Globe className={className} />;
}

/**
 * Graceful thumbnail display:
 * 1. Renders validated user-provided thumbnail URL.
 * 2. Falls back cleanly on load error or when absent to a minimal monochrome placeholder with source icon & label.
 */
export function LinkThumbnail({
  linkId,
  thumbnailUrl,
  title,
  sourceType = 'reading',
  platform = 'web',
  sourceName,
  sourceIcon,
  sourceColor,
  url,
  className,
  imageClassName,
  compact = false,
  usePreviewProxy = false,
  onUnavailable,
}: {
  linkId?: string;
  thumbnailUrl: string | null | undefined;
  title: string;
  sourceType?: SourceType | null;
  platform?: SourcePlatform | string | null;
  sourceName?: string | null;
  sourceIcon?: string | null;
  sourceColor?: string | null;
  url?: string;
  className?: string;
  imageClassName?: string;
  compact?: boolean;
  usePreviewProxy?: boolean;
  onUnavailable?: () => void;
}) {
  const [failedDirectUrl, setFailedDirectUrl] = React.useState<string | null>(null);
  const [failedProxyKey, setFailedProxyKey] = React.useState<string | null>(null);

  const trimmedUrl = thumbnailUrl?.trim() || null;
  const proxyUrl = linkId
    ? `/api/links/${encodeURIComponent(linkId)}/thumbnail`
    : usePreviewProxy && trimmedUrl
      ? `/api/links/thumbnail?url=${encodeURIComponent(trimmedUrl)}`
      : null;
  const proxyKey = trimmedUrl && proxyUrl ? `${proxyUrl}:${trimmedUrl}` : null;

  const isMixedContentOnHttps =
    typeof window !== 'undefined' &&
    window.location.protocol === 'https:' &&
    Boolean(trimmedUrl?.startsWith('http://'));

  const directSrc =
    trimmedUrl && !isMixedContentOnHttps && failedDirectUrl !== trimmedUrl ? trimmedUrl : null;
  const fallbackProxySrc =
    trimmedUrl && proxyUrl && proxyKey && failedProxyKey !== proxyKey ? proxyUrl : null;

  const activeSrc = directSrc ?? fallbackProxySrc;

  if (activeSrc) {
    const usingDirect = activeSrc === directSrc;
    return (
      <div className={cn('relative overflow-hidden bg-muted', className)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={activeSrc}
          alt={title}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => {
            if (usingDirect && trimmedUrl) {
              setFailedDirectUrl(trimmedUrl);
              if (!fallbackProxySrc) {
                onUnavailable?.();
              }
            } else if (proxyKey) {
              setFailedProxyKey(proxyKey);
              onUnavailable?.();
            }
          }}
          className={cn('absolute inset-0 h-full w-full object-cover', imageClassName)}
        />
      </div>
    );
  }

  const label =
    sourceName?.trim() ||
    (platform && platform !== 'web'
      ? getPlatformLabel(platform, url)
      : sourceType
        ? getSourceTypeLabel(sourceType)
        : 'Saved Link');

  return (
    <div
      className={cn(
        'relative flex flex-col items-center justify-center overflow-hidden bg-muted/60 text-muted-foreground',
        className
      )}
    >
      <div
        className={cn(
          'flex items-center justify-center rounded-lg border border-border bg-card shadow-2xs',
          compact ? 'h-8 w-8' : 'h-10 w-10'
        )}
      >
        {sourceIcon ? (
          <CollectionIcon
            name={sourceIcon}
            className={cn(compact ? 'h-4 w-4' : 'h-5 w-5')}
            style={sourceColor ? { color: sourceColor } : undefined}
          />
        ) : (
          <SourceTypeIcon
            sourceType={sourceType}
            className={cn(compact ? 'h-4 w-4' : 'h-5 w-5', 'text-foreground/80')}
          />
        )}
      </div>
      {!compact && <span className="mt-2 px-2 text-center text-[11px] font-medium">{label}</span>}
    </div>
  );
}

/**
 * Overlay play trigger rendered on video thumbnails:
 * opens the in-app player when `onClick` is provided, or launches the source URL directly (native app on mobile) via `href`.
 */
export function ThumbnailPlayButton({
  title,
  hasThumbnail,
  compact = false,
  href,
  providerLabel,
  onClick,
}: {
  title: string;
  hasThumbnail: boolean;
  compact?: boolean;
  href?: string;
  providerLabel?: string;
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
}) {
  const sharedClassName = cn(
    'flex items-center justify-center rounded-full border border-white/25 bg-black/70 text-white backdrop-blur-md shadow-sm transition-all hover:scale-110 hover:bg-black/85 active:scale-95 cursor-pointer',
    compact
      ? 'absolute inset-0 m-auto h-7 w-7'
      : hasThumbnail
        ? 'absolute left-1/2 top-1/2 z-10 h-12 w-12 -translate-x-1/2 -translate-y-1/2'
        : 'absolute left-2.5 top-2.5 z-10 h-8 w-8'
  );

  const icon = (
    <Play
      className={cn(
        'translate-x-[1px] fill-white text-white',
        compact || !hasThumbnail ? 'h-3.5 w-3.5' : 'h-5 w-5'
      )}
    />
  );

  if (href) {
    const label = providerLabel ? `Play video on ${providerLabel}` : 'Play video';
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        onClick={e => e.stopPropagation()}
        aria-label={`${label} for ${title}`}
        title={label}
        className={sharedClassName}
      >
        {icon}
      </a>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Play video for ${title}`}
      title="Play video"
      className={sharedClassName}
    >
      {icon}
    </button>
  );
}
