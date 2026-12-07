'use client';

import * as React from 'react';
import { BookOpen, Clapperboard, Globe, MessageSquareText } from 'lucide-react';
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
  thumbnailUrl,
  title,
  sourceType = 'reading',
  platform = 'web',
  sourceName,
  sourceIcon,
  sourceColor,
  url,
  className,
  compact = false,
}: {
  thumbnailUrl: string | null | undefined;
  title: string;
  sourceType?: SourceType | null;
  platform?: SourcePlatform | string | null;
  sourceName?: string | null;
  sourceIcon?: string | null;
  sourceColor?: string | null;
  url?: string;
  className?: string;
  compact?: boolean;
}) {
  const [failedUrl, setFailedUrl] = React.useState<string | null>(null);
  const hasError = Boolean(thumbnailUrl && failedUrl === thumbnailUrl);

  if (thumbnailUrl && !hasError) {
    return (
      <div className={cn('relative overflow-hidden bg-muted', className)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={thumbnailUrl}
          alt={title}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailedUrl(thumbnailUrl)}
          className="h-full w-full object-cover"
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
