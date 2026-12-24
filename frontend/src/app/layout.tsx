import type { Metadata, Viewport } from 'next';
import { Inter, Tiro_Bangla } from 'next/font/google';
import type { ReactNode } from 'react';
import { DEFAULT_PREVIEW, SITE_DESCRIPTION, SITE_NAME, SITE_TAGLINE, SITE_URL, SOCIAL_PROFILES, SUPPORT_EMAIL, jsonLd } from '@/lib/seo';
import { Providers } from './providers';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });
// Bangla in chats. Not preloaded: a browser fetches it only once there is Bangla on screen.
const tiroBangla = Tiro_Bangla({ subsets: ['bengali'], weight: '400', variable: '--font-tiro-bangla', display: 'swap', preload: false });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: SITE_NAME,
  title: { default: `${SITE_NAME}: ${SITE_TAGLINE.toLowerCase()}`, template: `%s · ${SITE_NAME}` },
  description: SITE_DESCRIPTION,
  keywords: ['art', 'artists', 'commissions', 'prints', 'original art', 'illustration', 'buy art', 'Tulio'],
  openGraph: {
    type: 'website',
    siteName: SITE_NAME,
    locale: 'en_US',
    url: '/',
    title: `${SITE_NAME}: ${SITE_TAGLINE.toLowerCase()}`,
    description: SITE_DESCRIPTION,
    images: [DEFAULT_PREVIEW],
  },
  twitter: {
    card: 'summary_large_image',
    title: `${SITE_NAME}: ${SITE_TAGLINE.toLowerCase()}`,
    description: SITE_DESCRIPTION,
    images: [DEFAULT_PREVIEW],
  },
  // Paste the token from Google Search Console (HTML tag method) into this env var to verify the site.
  ...(process.env.GOOGLE_SITE_VERIFICATION ? { verification: { google: process.env.GOOGLE_SITE_VERIFICATION } } : {}),
};

// Tells search engines (and AI answers) who Tulio is: name, logo, address and official profiles.
const BRAND_DATA = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      '@id': `${SITE_URL}/#organization`,
      name: SITE_NAME,
      url: `${SITE_URL}/`,
      logo: `${SITE_URL}/icon-512.png`,
      description: SITE_DESCRIPTION,
      email: SUPPORT_EMAIL,
      contactPoint: { '@type': 'ContactPoint', contactType: 'customer support', email: SUPPORT_EMAIL },
      ...(SOCIAL_PROFILES.length ? { sameAs: SOCIAL_PROFILES } : {}),
    },
    {
      '@type': 'WebSite',
      '@id': `${SITE_URL}/#website`,
      name: SITE_NAME,
      url: `${SITE_URL}/`,
      description: SITE_DESCRIPTION,
      publisher: { '@id': `${SITE_URL}/#organization` },
    },
  ],
};

export const viewport: Viewport = { themeColor: '#e9e6fb', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${tiroBangla.variable}`}>
      <body className="min-h-dvh font-sans antialiased">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(BRAND_DATA) }} />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
