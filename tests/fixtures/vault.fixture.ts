export const TEST_IDS = {
  userId: '550e8400-e29b-41d4-a716-446655440000',
  collectionId: '550e8400-e29b-41d4-a716-446655440001',
  linkId: '550e8400-e29b-41d4-a716-446655440002',
  sourceId: '550e8400-e29b-41d4-a716-446655440003',
} as const;

export const SAMPLE_SOURCE_URLS = {
  igCanonical: 'https://www.instagram.com/reel/C8xYz123AbC/',
  igWithTracking:
    'https://www.instagram.com/reel/C8xYz123AbC/?igsh=MTIzNDU2Nzg=&utm_source=ig_web_copy_link',
  igPost: 'https://www.instagram.com/p/AbCdEf12345/?utm_source=ig_web_copy_link',
  youtubeShort: 'https://www.youtube.com/shorts/dQw4w9WgXcQ?si=abc123',
  xPost: 'https://x.com/karpathy/status/123456789?s=20&t=xyz',
  substack: 'https://stratechery.substack.com/p/the-ai-platforms?utm_source=substack',
} as const;
