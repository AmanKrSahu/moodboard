import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchLinkMetadataPreview, fetchSafeThumbnailImage } from '@/lib/utils/link-metadata';

describe('fetchLinkMetadataPreview', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('rejects private or invalid URLs without issuing network requests', async () => {
    const fetchSpy = vi.fn();
    globalThis.fetch = fetchSpy as unknown as typeof fetch;

    expect(await fetchLinkMetadataPreview('http://localhost:3000/secret')).toEqual({
      title: null,
      description: null,
      thumbnailUrl: null,
    });
    expect(await fetchLinkMetadataPreview('http://192.168.1.10/admin')).toEqual({
      title: null,
      description: null,
      thumbnailUrl: null,
    });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('extracts YouTube metadata via oEmbed when complete', async () => {
    const fetchSpy = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          title: 'Building AI Agents',
          author_name: 'DeepMind',
          thumbnail_url: 'https://i.ytimg.com/vi/abc123/hqdefault.jpg',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );
    globalThis.fetch = fetchSpy as unknown as typeof fetch;

    const preview = await fetchLinkMetadataPreview('https://www.youtube.com/watch?v=abc123');
    expect(preview).toEqual({
      title: 'Building AI Agents',
      description: 'By DeepMind',
      thumbnailUrl: 'https://i.ytimg.com/vi/abc123/hqdefault.jpg',
    });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it('parses OpenGraph metadata, decodes HTML entities, and resolves relative thumbnails', async () => {
    const html = `
      <!doctype html>
      <html>
        <head>
          <meta property="og:title" content="Prompting &amp; Systems &#39;Guide&#39;" />
          <meta property="og:description" content="Practical &quot;notes&quot; for engineers" />
          <meta property="og:image" content="/assets/cover.png" />
        </head>
        <body>Hello</body>
      </html>
    `;

    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(html, {
        status: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      })
    ) as unknown as typeof fetch;

    const preview = await fetchLinkMetadataPreview('https://example.com/posts/prompting');
    expect(preview).toEqual({
      title: "Prompting & Systems 'Guide'",
      description: 'Practical "notes" for engineers',
      thumbnailUrl: 'https://example.com/assets/cover.png',
    });
  });

  it('ignores unsafe thumbnail schemes and handles failed fetches gracefully', async () => {
    const unsafeHtml = `
      <html>
        <head>
          <title>Fallback Page Title</title>
          <meta property="og:image" content="javascript:alert(1)" />
        </head>
      </html>
    `;

    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(unsafeHtml, {
        status: 200,
        headers: { 'Content-Type': 'text/html' },
      })
    ) as unknown as typeof fetch;

    expect(await fetchLinkMetadataPreview('https://example.com/article')).toEqual({
      title: 'Fallback Page Title',
      description: null,
      thumbnailUrl: null,
    });

    globalThis.fetch = vi
      .fn()
      .mockRejectedValue(new Error('Network error')) as unknown as typeof fetch;
    expect(await fetchLinkMetadataPreview('https://example.com/offline')).toEqual({
      title: null,
      description: null,
      thumbnailUrl: null,
    });
  });

  it('validates and fetches raster images safely while blocking private hosts and SVG/HTML payloads', async () => {
    const fetchSpy = vi.fn();
    globalThis.fetch = fetchSpy as unknown as typeof fetch;

    expect(await fetchSafeThumbnailImage('http://127.0.0.1/secret.png')).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();

    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response('<svg></svg>', {
        status: 200,
        headers: { 'Content-Type': 'image/svg+xml' },
      })
    ) as unknown as typeof fetch;
    expect(await fetchSafeThumbnailImage('https://example.com/icon.svg')).toBeNull();

    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(new Uint8Array([1, 2, 3]), {
        status: 200,
        headers: { 'Content-Type': 'image/jpeg' },
      })
    ) as unknown as typeof fetch;
    const payload = await fetchSafeThumbnailImage('https://cdn.example.com/photo.jpg');
    expect(payload?.contentType).toBe('image/jpeg');
    expect(payload?.body.byteLength).toBe(3);
  });
});
