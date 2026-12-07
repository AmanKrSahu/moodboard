import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { LinkThumbnail } from '@/components/links/link-thumbnail';

describe('LinkThumbnail component', () => {
  it('renders platform placeholder when no thumbnail URL is provided', () => {
    render(
      <LinkThumbnail
        thumbnailUrl={null}
        title="Sample Video"
        sourceType="video"
        platform="youtube"
      />
    );
    expect(screen.getByText('YouTube')).toBeInTheDocument();
  });

  it('prefers custom sourceName in placeholder when provided', () => {
    render(
      <LinkThumbnail
        thumbnailUrl={null}
        title="Creator Post"
        sourceType="post"
        platform="instagram"
        sourceName="Instagram"
        sourceIcon="Camera"
        sourceColor="#E1306C"
      />
    );
    expect(screen.getByText('Instagram')).toBeInTheDocument();
  });

  it('renders image and falls back cleanly on image error', () => {
    render(
      <LinkThumbnail
        thumbnailUrl="https://images.example.com/item.jpg"
        title="Sample Link"
        sourceType="reading"
        platform="medium"
      />
    );
    const img = screen.getByRole('img', { name: 'Sample Link' });
    expect(img).toHaveAttribute('src', 'https://images.example.com/item.jpg');

    fireEvent.error(img);
    expect(screen.queryByRole('img', { name: 'Sample Link' })).not.toBeInTheDocument();
    expect(screen.getByText('Medium')).toBeInTheDocument();
  });
});
