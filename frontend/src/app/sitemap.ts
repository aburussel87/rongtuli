import type { MetadataRoute } from 'next';
import { LEARN_SLUGS } from '@/features/learn/content';
import { LEGAL } from '@/lib/legal';
import { SITE_URL, apiGet } from '@/lib/seo';

// Built on request and cached for an hour, so new artwork shows up without a redeploy.
// Submit `${SITE_URL}/sitemap.xml` in Google Search Console.
export const revalidate = 3600;

type SitemapData = {
  artworks: { slug: string; updatedAt: string }[];
  artists: { username: string; updatedAt: string }[];
};

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const fixed: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/`, lastModified: now, changeFrequency: 'daily', priority: 1 },
    { url: `${SITE_URL}/explore`, lastModified: now, changeFrequency: 'hourly', priority: 0.9 },
    { url: `${SITE_URL}/jobs`, lastModified: now, changeFrequency: 'daily', priority: 0.7 },
    { url: `${SITE_URL}/pricing`, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${SITE_URL}/about`, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${SITE_URL}/help`, changeFrequency: 'monthly', priority: 0.5 },
    ...LEARN_SLUGS.map((slug) => ({ url: `${SITE_URL}/learn/${slug}`, changeFrequency: 'monthly' as const, priority: 0.5 })),
    ...Object.keys(LEGAL).map((slug) => ({
      url: `${SITE_URL}/legal/${slug}`,
      changeFrequency: 'yearly' as const,
      priority: 0.3,
    })),
  ];

  const data = await apiGet<SitemapData>('/sitemap', 3600);
  if (!data) return fixed;

  return [
    ...fixed,
    ...data.artists.map((a) => ({
      url: `${SITE_URL}/@${a.username}`,
      lastModified: new Date(a.updatedAt),
      changeFrequency: 'weekly' as const,
      priority: 0.7,
    })),
    ...data.artworks.map((a) => ({
      url: `${SITE_URL}/art/${a.slug}`,
      lastModified: new Date(a.updatedAt),
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    })),
  ];
}
