'use client';

import * as React from 'react';
import { ArrowUpRight, Pause, Play, RotateCcw, RotateCw, Volume2, VolumeX, X } from 'lucide-react';
import { getLinkDisplayTitle, getPlatformLabel } from '@/lib/utils/source';
import { resolvePlayableVideo, type PlayableVideo } from '@/lib/utils/video-embed';
import type { SavedLink } from '@/types';
import { cn } from '@/lib/utils';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';

function formatPlaybackTime(seconds: number): string {
  const safe = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

function DirectVideoPlayer({
  src,
  title,
  externalUrl,
  platformName,
}: {
  src: string;
  title: string;
  externalUrl: string;
  platformName: string;
}) {
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const [currentTime, setCurrentTime] = React.useState(0);
  const [duration, setDuration] = React.useState(0);
  const [isPaused, setIsPaused] = React.useState(false);
  const [isMuted, setIsMuted] = React.useState(false);
  const [hasError, setHasError] = React.useState(false);

  const handleTogglePlay = () => {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      const p = el.play?.();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {});
      }
      setIsPaused(false);
    } else {
      el.pause?.();
      setIsPaused(true);
    }
  };

  const handleSeekRelative = (delta: number) => {
    const el = videoRef.current;
    const max = duration || 0;
    const next = Math.max(0, Math.min(max || currentTime + delta, currentTime + delta));
    setCurrentTime(next);
    if (el) {
      el.currentTime = next;
    }
  };

  const handleScrubberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = Number.parseFloat(e.target.value);
    setCurrentTime(next);
    if (videoRef.current) {
      videoRef.current.currentTime = next;
    }
  };

  const handleToggleMute = () => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    if (videoRef.current) {
      videoRef.current.muted = nextMuted;
    }
  };

  if (hasError) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-3 p-6 text-center text-white">
        <p className="text-sm font-medium">Unable to play this video inline.</p>
        <p className="max-w-xs text-xs text-white/65">
          The source server may block direct playback. Open it directly on {platformName}.
        </p>
        <a
          href={externalUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-8 items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3.5 text-xs font-medium text-white backdrop-blur-md transition-colors hover:bg-white/20"
        >
          <ArrowUpRight className="h-3.5 w-3.5" />
          Open on {platformName}
        </a>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full bg-black">
      <video
        ref={videoRef}
        src={src}
        autoPlay
        playsInline
        muted={isMuted}
        aria-label={title}
        onTimeUpdate={() => {
          if (videoRef.current) {
            setCurrentTime(videoRef.current.currentTime);
          }
        }}
        onLoadedMetadata={e => {
          const d = e.currentTarget.duration;
          if (d && !Number.isNaN(d) && d > 0) {
            setDuration(d);
          }
        }}
        onPlay={() => setIsPaused(false)}
        onPause={() => setIsPaused(true)}
        onEnded={() => setIsPaused(true)}
        onError={() => setHasError(true)}
        onClick={handleTogglePlay}
        className="h-full w-full cursor-pointer object-contain"
      />

      <button
        type="button"
        onClick={handleToggleMute}
        aria-label={isMuted ? 'Unmute video' : 'Mute video'}
        title={isMuted ? 'Unmute' : 'Mute'}
        className="absolute left-3.5 top-3.5 z-20 flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-black/60 text-white backdrop-blur-md transition-colors hover:bg-black/85 cursor-pointer"
      >
        {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
      </button>

      <div className="absolute inset-x-0 bottom-0 z-20 flex flex-col gap-2 bg-linear-to-t from-black/90 via-black/55 to-transparent px-4 pb-[max(0.875rem,env(safe-area-inset-bottom))] pt-8">
        <input
          type="range"
          min={0}
          max={duration || 100}
          step={0.1}
          value={currentTime}
          aria-label="Seek video position"
          onChange={handleScrubberChange}
          className="h-1 w-full cursor-pointer appearance-none rounded-full bg-white/30 accent-white transition-all hover:h-1.5 focus:outline-none"
        />

        <div className="flex items-center justify-between gap-3 text-white">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleTogglePlay}
              aria-label={isPaused ? 'Play video' : 'Pause video'}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-black transition-transform hover:scale-105 active:scale-95 cursor-pointer"
            >
              {isPaused ? (
                <Play className="h-4 w-4 translate-x-0.5 fill-black" />
              ) : (
                <Pause className="h-4 w-4 fill-black" />
              )}
            </button>
            <button
              type="button"
              onClick={() => handleSeekRelative(-10)}
              aria-label="Rewind 10 seconds"
              title="Rewind 10 seconds"
              className="flex h-8 items-center gap-1 rounded-full border border-white/20 bg-black/60 px-2.5 text-[11px] font-medium text-white backdrop-blur-md transition-colors hover:bg-black/85 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>10s</span>
            </button>
            <button
              type="button"
              onClick={() => handleSeekRelative(10)}
              aria-label="Forward 10 seconds"
              title="Forward 10 seconds"
              className="flex h-8 items-center gap-1 rounded-full border border-white/20 bg-black/60 px-2.5 text-[11px] font-medium text-white backdrop-blur-md transition-colors hover:bg-black/85 cursor-pointer"
            >
              <RotateCw className="h-3.5 w-3.5" />
              <span>10s</span>
            </button>
          </div>

          <span className="font-mono text-xs tabular-nums text-white/90">
            {formatPlaybackTime(currentTime)}
            <span className="mx-1 text-white/45">/</span>
            <span className="text-white/70">{formatPlaybackTime(duration)}</span>
          </span>
        </div>
      </div>
    </div>
  );
}

function VideoPlayerModalInner({ link, playable }: { link: SavedLink; playable: PlayableVideo }) {
  const displayTitle = getLinkDisplayTitle(link.title, link.url);
  const platformName = link.sourceName?.trim() || getPlatformLabel(link.platform, link.url);
  const isPortrait = playable.aspect === 'portrait';

  return (
    <div className="flex h-full w-full flex-col bg-black text-white">
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/10 bg-black/90 px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-5">
        <div className="min-w-0 flex-1">
          <DialogTitle className="truncate text-sm font-semibold text-white">
            {displayTitle}
          </DialogTitle>
          <DialogDescription className="truncate text-[11px] text-white/60">
            {platformName} · {link.collectionName}
          </DialogDescription>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <a
            href={link.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 text-xs font-medium text-white transition-colors hover:bg-white/20"
            title={`Open on ${platformName}`}
          >
            <ArrowUpRight className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Open on {platformName}</span>
            <span className="sm:hidden">Open</span>
          </a>

          <DialogClose
            aria-label="Close video player"
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
          >
            <X className="h-4 w-4" />
          </DialogClose>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 items-center justify-center bg-black">
        {playable.kind === 'video' ? (
          <div className="h-full w-full sm:aspect-video sm:h-auto">
            <DirectVideoPlayer
              src={playable.src}
              title={displayTitle}
              externalUrl={link.url}
              platformName={platformName}
            />
          </div>
        ) : (
          <div
            className={cn(
              'w-full overflow-hidden bg-black',
              isPortrait
                ? 'h-full sm:aspect-[9/16] sm:h-[min(76dvh,680px)] sm:w-auto'
                : 'aspect-video'
            )}
          >
            <iframe
              src={playable.embedUrl}
              title={displayTitle}
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
              className="h-full w-full border-0"
            />
          </div>
        )}
      </div>
    </div>
  );
}

export function VideoPlayerModal({
  open,
  onOpenChange,
  link,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  link: SavedLink | null;
}) {
  const playable = React.useMemo(
    () => (link ? resolvePlayableVideo(link.url, link.sourceType) : null),
    [link]
  );

  const isPortrait = playable?.aspect === 'portrait';

  return (
    <Dialog open={open && Boolean(link && playable)} onOpenChange={onOpenChange}>
      <DialogContent
        hideCloseButton
        className={cn(
          'gap-0 overflow-hidden border-0 bg-black p-0 text-white shadow-2xl',
          'inset-0 h-dvh max-h-dvh w-screen max-w-none translate-x-0 translate-y-0 rounded-none',
          'sm:inset-auto sm:left-1/2 sm:top-1/2 sm:h-auto sm:max-h-[90dvh] sm:w-[calc(100%-2rem)] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl sm:border sm:border-white/15',
          isPortrait ? 'sm:max-w-[420px]' : 'sm:max-w-4xl'
        )}
      >
        {open && link && playable ? (
          <VideoPlayerModalInner key={link.id} link={link} playable={playable} />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
