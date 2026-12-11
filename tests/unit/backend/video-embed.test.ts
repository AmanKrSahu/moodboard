import { describe, expect, it } from 'vitest';
import { resolvePlayableVideo, resolveVideoPlayAction } from '@/lib/utils/video-embed';

describe('resolvePlayableVideo', () => {
  it('resolves YouTube watch, short, and youtu.be URLs into inline-ready landscape/portrait embeds', () => {
    expect(resolvePlayableVideo('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toEqual({
      kind: 'iframe',
      provider: 'youtube',
      providerLabel: 'YouTube',
      embedUrl: 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1&rel=0&playsinline=1',
      aspect: 'landscape',
    });

    expect(resolvePlayableVideo('https://youtu.be/dQw4w9WgXcQ')).toEqual({
      kind: 'iframe',
      provider: 'youtube',
      providerLabel: 'YouTube',
      embedUrl: 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1&rel=0&playsinline=1',
      aspect: 'landscape',
    });

    expect(resolvePlayableVideo('https://www.youtube.com/shorts/abc123XYZ')).toEqual({
      kind: 'iframe',
      provider: 'youtube',
      providerLabel: 'YouTube',
      embedUrl: 'https://www.youtube-nocookie.com/embed/abc123XYZ?autoplay=1&rel=0&playsinline=1',
      aspect: 'portrait',
    });
  });

  it('returns null for Instagram links whose embeds block inline Reel playback', () => {
    expect(resolvePlayableVideo('https://www.instagram.com/reel/Dgoj0a-BQpx/')).toBeNull();
    expect(resolvePlayableVideo('https://www.instagram.com/p/C7h9QvZx2_a/', 'video')).toBeNull();
  });

  it('resolves TikTok, Vimeo, Loom, and direct video files', () => {
    expect(
      resolvePlayableVideo('https://www.tiktok.com/@creator/video/7345678901234567890')
    ).toEqual({
      kind: 'iframe',
      provider: 'tiktok',
      providerLabel: 'TikTok',
      embedUrl: 'https://www.tiktok.com/player/v1/7345678901234567890?autoplay=1',
      aspect: 'portrait',
    });

    expect(resolvePlayableVideo('https://vimeo.com/123456789')).toEqual({
      kind: 'iframe',
      provider: 'vimeo',
      providerLabel: 'Vimeo',
      embedUrl: 'https://player.vimeo.com/video/123456789?autoplay=1',
      aspect: 'landscape',
    });

    expect(resolvePlayableVideo('https://www.loom.com/share/abc123def456')).toEqual({
      kind: 'iframe',
      provider: 'loom',
      providerLabel: 'Loom',
      embedUrl: 'https://www.loom.com/embed/abc123def456?autoplay=1',
      aspect: 'landscape',
    });

    expect(resolvePlayableVideo('https://cdn.example.com/media/demo.mp4')).toEqual({
      kind: 'video',
      provider: 'direct',
      providerLabel: 'Video',
      src: 'https://cdn.example.com/media/demo.mp4',
      aspect: 'landscape',
    });
  });

  it('returns null for articles or invalid URLs', () => {
    expect(resolvePlayableVideo('https://stratechery.com/2026/some-essay/')).toBeNull();
    expect(resolvePlayableVideo('not-a-url')).toBeNull();
  });
});

describe('resolveVideoPlayAction', () => {
  it('returns inline mode for embeddable/direct videos and external handoff for Instagram Reels', () => {
    const yt = resolveVideoPlayAction('https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'video');
    expect(yt?.mode).toBe('inline');

    expect(
      resolveVideoPlayAction('https://www.instagram.com/reel/Dgoj0a-BQpx/', 'video', 'Instagram')
    ).toEqual({
      mode: 'external',
      providerLabel: 'Instagram',
    });

    expect(
      resolveVideoPlayAction('https://www.instagram.com/p/C7h9QvZx2_a/', 'post', 'Instagram')
    ).toBeNull();
    expect(
      resolveVideoPlayAction('https://stratechery.com/2026/some-essay/', 'reading', 'Web')
    ).toBeNull();
  });
});
