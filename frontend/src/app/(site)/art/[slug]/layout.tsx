import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { DEFAULT_PREVIEW, SITE_URL, apiGet, clip } from '@/lib/seo';

type ArtworkMeta = {
  slug: string;
  title: string;
  description?: string | null;
  images: { url: string; width?: number | null; height?: number | null }[];
  artist: { displayName: string; username: string };
};

// Link previews for a single artwork: its title, the artist and, when the artist allows free
// downloads, the artwork itself. Other apps can't show a picture without getting a copy of it.
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const art = await apiGet<ArtworkMeta>(`/artworks/${encodeURIComponent(slug)}`);
  if (!art) return { title: 'Artwork', robots: { index: false } };

  const title = `${art.title} by ${art.artist.displayName}`;
  const description =
    clip(art.description) ?? `${art.title}, an original artwork by ${art.artist.displayName} (@${art.artist.username}) on Tulio.`;
  const image = art.images[0];
  const images = image?.url.split('?')[0].endsWith('.webp')
    ? [{ url: image.url, alt: art.title, ...(image.width && image.height ? { width: image.width, height: image.height } : {}) }]
    : [DEFAULT_PREVIEW];
  const url = `${SITE_URL}/art/${art.slug}`;

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { type: 'article', url, title, description, images },
    twitter: { card: 'summary_large_image', title, description, images },
  };
}

export default function ArtworkLayout({ children }: { children: ReactNode }) {
  return children;
}
