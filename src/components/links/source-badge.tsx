import { getPlatformLabel, getSourceTypeLabel } from '@/lib/utils/source';
import type { SourcePlatform, SourceType } from '@/types';
import { cn } from '@/lib/utils';
import { CollectionIcon } from '@/components/collections/collection-icon';
import { SourceTypeIcon } from '@/components/links/link-thumbnail';

export function SourceBadge({
  sourceName,
  sourceIcon,
  sourceColor,
  platform,
  sourceType,
  url,
  className,
}: {
  sourceName?: string | null;
  sourceIcon?: string | null;
  sourceColor?: string | null;
  platform?: SourcePlatform | string | null;
  sourceType: SourceType;
  url?: string;
  className?: string;
}) {
  const displayLabel = sourceName?.trim() || getPlatformLabel(platform, url);
  const typeLabel = getSourceTypeLabel(sourceType);
  const showTypeSuffix = displayLabel.toLowerCase() !== typeLabel.toLowerCase();

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border border-border bg-background px-2 py-0.5 text-[11px] font-medium text-muted-foreground',
        className
      )}
    >
      {sourceIcon ? (
        <CollectionIcon
          name={sourceIcon}
          className="h-3 w-3 shrink-0"
          style={sourceColor ? { color: sourceColor } : undefined}
        />
      ) : (
        <SourceTypeIcon sourceType={sourceType} className="h-3 w-3 shrink-0 text-foreground/75" />
      )}
      <span className="max-w-[120px] truncate">{displayLabel}</span>
      {showTypeSuffix && <span className="text-muted-foreground/70">· {typeLabel}</span>}
    </span>
  );
}
