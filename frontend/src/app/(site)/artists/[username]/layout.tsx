import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { SITE_URL, apiGet, clip } from '@/lib/seo';

type ArtistMeta = {
  username: string;
  displayName: string;
  bio?: string | null;
  avatarUrl?: string | null;
  bannerUrl?: string | null;
};

// Link previews for an artist profile: name, bio, and banner (or avatar) as the image.
export async function generateMetadata({ params }: { params: Promise<{ username: string }> }): Promise<Metadata> {
  const { username } = await params;
  const p = await apiGet<ArtistMeta>(`/artists/${encodeURIComponent(username)}`);
  if (!p) return { title: 'Artist', robots: { index: false } };

  const title = `${p.displayName} (@${p.username})`;
  const description = clip(p.bio) ?? `See artwork by ${p.displayName} on Rongtuli, and buy prints or request a commission.`;
  const url = `${SITE_URL}/@${p.username}`;
  const pic = p.bannerUrl ?? p.avatarUrl;
  const images = pic ? [{ url: pic, alt: p.displayName }] : undefined;

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { type: 'profile', url, title, description, username: p.username, ...(images ? { images } : {}) },
    twitter: { card: p.bannerUrl ? 'summary_large_image' : 'summary', title, description, ...(images ? { images } : {}) },
  };
}

export default function ArtistLayout({ children }: { children: ReactNode }) {
  return children;
}
