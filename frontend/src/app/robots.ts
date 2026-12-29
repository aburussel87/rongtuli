import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/seo';

// Private, per-account pages are kept out of search; everything else is crawlable.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: [
        '/api/',
        '/studio',
        '/cart',
        '/checkout',
        '/receipts',
        '/orders',
        '/commissions',
        '/messages',
        '/notifications',
        '/saved',
        '/following',
        '/settings',
        '/disputes',
        '/upload',
        '/login',
        '/signup',
        '/welcome',
      ],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
