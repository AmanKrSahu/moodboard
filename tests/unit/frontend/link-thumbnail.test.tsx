import { describe, expect, it, vi } from 'vitest';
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

  it('falls back to the same-origin proxy endpoint when linkId is provided before showing placeholder', () => {
    const onUnavailable = vi.fn();
    render(
      <LinkThumbnail
        linkId="link-42"
        thumbnailUrl="https://cdn.example.com/expired.jpg"
        title="Instagram Reel"
        sourceType="video"
        platform="instagram"
        onUnavailable={onUnavailable}
      />
    );

    const directImg = screen.getByRole('img', { name: 'Instagram Reel' });
    expect(directImg).toHaveAttribute('src', 'https://cdn.example.com/expired.jpg');

    fireEvent.error(directImg);
    expect(onUnavailable).not.toHaveBeenCalled();

    const proxyImg = screen.getByRole('img', { name: 'Instagram Reel' });
    expect(proxyImg).toHaveAttribute('src', '/api/links/link-42/thumbnail');

    fireEvent.error(proxyImg);
    expect(onUnavailable).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('img', { name: 'Instagram Reel' })).not.toBeInTheDocument();
    expect(screen.getByText('Instagram')).toBeInTheDocument();
  });
});
