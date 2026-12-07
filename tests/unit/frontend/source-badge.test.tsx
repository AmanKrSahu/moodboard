import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { SourceBadge } from '@/components/links/source-badge';

describe('SourceBadge component', () => {
  it('renders custom sourceName and category when source is linked', () => {
    render(
      <SourceBadge
        sourceName="Instagram"
        sourceIcon="Camera"
        sourceColor="#E1306C"
        platform="instagram"
        sourceType="video"
        url="https://www.instagram.com/reel/abc123/"
      />
    );

    expect(screen.getByText('Instagram')).toBeInTheDocument();
    expect(screen.getByText(/Video/i)).toBeInTheDocument();
  });

  it('falls back to platform label when custom sourceName is absent', () => {
    render(
      <SourceBadge
        platform="youtube"
        sourceType="video"
        url="https://www.youtube.com/watch?v=123"
      />
    );

    expect(screen.getByText('YouTube')).toBeInTheDocument();
  });
});
