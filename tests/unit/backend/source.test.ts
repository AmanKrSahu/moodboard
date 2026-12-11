import { describe, it, expect } from 'vitest';
import {
  getLinkDisplayTitle,
  matchSourceForUrl,
  normalizeSourceUrl,
  parseSocialDescription,
  validateSafeImageUrl,
} from '@/lib/utils/source';
import type { Source } from '@/types';
import { SAMPLE_SOURCE_URLS } from '../../fixtures/vault.fixture';

describe('Multi-Source URL Classification & Thumbnail Helpers', () => {
  it('normalizes Instagram Reels as video and strips tracking params', () => {
    const res = normalizeSourceUrl(SAMPLE_SOURCE_URLS.igWithTracking);
    expect(res.valid).toBe(true);
    if (res.valid) {
      expect(res.normalizedUrl).toBe(SAMPLE_SOURCE_URLS.igCanonical);
      expect(res.platform).toBe('instagram');
      expect(res.sourceType).toBe('video');
    }
  });

  it('classifies YouTube, TikTok, Instagram Posts, X, LinkedIn, Medium, Substack, and web articles', () => {
    const igPost = normalizeSourceUrl(SAMPLE_SOURCE_URLS.igPost);
    expect(igPost.valid && igPost.sourceType).toBe('post');
    expect(igPost.valid && igPost.platform).toBe('instagram');

    const yt = normalizeSourceUrl(SAMPLE_SOURCE_URLS.youtubeShort);
    expect(yt.valid && yt.platform).toBe('youtube');
    expect(yt.valid && yt.sourceType).toBe('video');
    expect(yt.valid && yt.normalizedUrl).toBe('https://www.youtube.com/shorts/dQw4w9WgXcQ');

    const tt = normalizeSourceUrl(
      'https://www.tiktok.com/@creator/video/7123456789?is_from_webapp=1'
    );
    expect(tt.valid && tt.platform).toBe('tiktok');
    expect(tt.valid && tt.sourceType).toBe('video');

    const x = normalizeSourceUrl(SAMPLE_SOURCE_URLS.xPost);
    expect(x.valid && x.platform).toBe('x');
    expect(x.valid && x.sourceType).toBe('post');
    expect(x.valid && x.normalizedUrl).toBe('https://x.com/karpathy/status/123456789');

    const li = normalizeSourceUrl(
      'https://www.linkedin.com/posts/someone_topic-123/?utm_source=share'
    );
    expect(li.valid && li.platform).toBe('linkedin');
    expect(li.valid && li.sourceType).toBe('post');

    const med = normalizeSourceUrl(
      'https://medium.com/@author/building-agentic-apps-1234?source=home'
    );
    expect(med.valid && med.platform).toBe('medium');
    expect(med.valid && med.sourceType).toBe('reading');

    const sub = normalizeSourceUrl(SAMPLE_SOURCE_URLS.substack);
    expect(sub.valid && sub.platform).toBe('substack');
    expect(sub.valid && sub.sourceType).toBe('reading');

    const web = normalizeSourceUrl('https://paulgraham.com/greatwork.html?utm_source=hn');
    expect(web.valid && web.platform).toBe('web');
    expect(web.valid && web.sourceType).toBe('reading');
    expect(web.valid && web.normalizedUrl).toBe('https://paulgraham.com/greatwork.html');
  });

  it('rejects private hosts and unsafe schemes', () => {
    expect(normalizeSourceUrl('http://localhost:3000/test').valid).toBe(false);
    expect(normalizeSourceUrl('http://127.0.0.1/secret').valid).toBe(false);
    expect(normalizeSourceUrl('javascript:alert(1)').valid).toBe(false);
    expect(normalizeSourceUrl('').valid).toBe(false);
  });

  it('accepts public HTTP/HTTPS thumbnail URLs and rejects unsafe schemes or localhost', () => {
    expect(validateSafeImageUrl('')).toEqual({ valid: true, url: null });
    expect(validateSafeImageUrl('https://images.example.com/thumb.jpg').valid).toBe(true);
    expect(validateSafeImageUrl('javascript:alert(1)').valid).toBe(false);
    expect(validateSafeImageUrl('data:image/png;base64,AAA').valid).toBe(false);
    expect(validateSafeImageUrl('http://127.0.0.1/test.png').valid).toBe(false);
    expect(validateSafeImageUrl('http://localhost:3000/a.png').valid).toBe(false);
  });

  it('extracts readable fallback titles', () => {
    expect(getLinkDisplayTitle('My Custom Title', SAMPLE_SOURCE_URLS.igCanonical)).toBe(
      'My Custom Title'
    );
    expect(getLinkDisplayTitle(null, 'https://www.instagram.com/reel/ABCDE12345/')).toBe(
      'Instagram Reel (ABCDE123)'
    );
    expect(getLinkDisplayTitle(null, SAMPLE_SOURCE_URLS.xPost)).toBe('X Post (@karpathy)');
  });

  it('matches saved user sources by official domain with generic fallback', () => {
    const now = new Date().toISOString();
    const sources: Source[] = [
      {
        id: 'src-ig',
        userId: 'u1',
        name: 'Instagram',
        sourceType: null,
        domains: 'instagram.com',
        icon: 'Camera',
        color: '#E1306C',
        linkCount: 0,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'src-yt',
        userId: 'u1',
        name: 'YouTube',
        sourceType: null,
        domains: 'youtube.com,youtu.be',
        icon: 'Play',
        color: '#EF4444',
        linkCount: 0,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'src-web',
        userId: 'u1',
        name: 'Web Article',
        sourceType: null,
        domains: '',
        icon: 'Globe',
        color: '#64748B',
        linkCount: 0,
        createdAt: now,
        updatedAt: now,
      },
    ];

    expect(matchSourceForUrl(SAMPLE_SOURCE_URLS.igCanonical, sources)?.id).toBe('src-ig');
    expect(matchSourceForUrl(SAMPLE_SOURCE_URLS.igPost, sources)?.id).toBe('src-ig');
    expect(matchSourceForUrl(SAMPLE_SOURCE_URLS.youtubeShort, sources)?.id).toBe('src-yt');
    expect(matchSourceForUrl('https://paulgraham.com/greatwork.html', sources)?.id).toBe('src-web');
    expect(matchSourceForUrl('not-a-url', sources)).toBeUndefined();
  });

  it('parses Instagram likes, comments, creator, date, and caption from OpenGraph descriptions', () => {
    expect(
      parseSocialDescription(
        '172K likes, 2,256 comments - dylan2045ad on December 6, 2026: "S.I about to give us 11D, even though we’re only wired for 3D.".'
      )
    ).toEqual({
      likes: '172K',
      comments: '2,256',
      author: '@dylan2045ad',
      postedAt: 'December 6, 2026',
      caption: 'S.I about to give us 11D, even though we’re only wired for 3D.',
    });

    expect(parseSocialDescription('A regular article summary')).toBeNull();
    expect(parseSocialDescription(null)).toBeNull();
  });
});
