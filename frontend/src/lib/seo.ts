// Server-side helpers for metadata, sitemap and link previews. Not for client components.
import { withDefaults, type Pricing } from './pricing';

export const SITE_NAME = 'Tulio';
export const SITE_TAGLINE = 'A home for independent artists';
export const SITE_DESCRIPTION =
  'Tulio is a marketplace for independent artists, based in Bangladesh. Share your work, sell paintings, prints and digital originals, and take commissions. AI-generated art is always labelled.';

/** Picture for link previews of pages without one of their own. */
export const DEFAULT_PREVIEW = { url: '/tulio-og.jpg?v=2', width: 1200, height: 630, alt: 'Tulio: a real artist painting on a canvas in a modern studio' };

/** Where members, buyers and press can reach a person. */
export const SUPPORT_EMAIL = 'support@tulio.bd';

/** Tulio's official social profiles (full URLs). Google uses them to tie the brand to this site. */
export const SOCIAL_PROFILES: string[] = [];

/** Serialise structured data for a <script type="application/ld+json"> tag, safe against "</script>". */
export function jsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

/** Public origin of this site, used for absolute URLs in link previews and the sitemap. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000').replace(/\/+$/, '');

const API_ORIGIN = (process.env.API_ORIGIN ?? 'http://localhost:4000').replace(/\/+$/, '');

/** GET a public API resource from the server. Returns null on any failure so pages still render. */
export async function apiGet<T>(path: string, revalidate = 300): Promise<T | null> {
  try {
    const res = await fetch(`${API_ORIGIN}/api${path}`, {
      next: { revalidate },
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

/** Prices for server-rendered pages; a change in the admin panel shows within a minute. In the browser, use usePricing(). */
export const getPricing = async () => withDefaults((await apiGet<Partial<Pricing>>('/pricing', 60)) ?? {});

/** Trim text for a meta description. */
export function clip(text: string | null | undefined, max = 160): string | undefined {
  if (!text) return undefined;
  const flat = text.replace(/\s+/g, ' ').trim();
  return flat.length <= max ? flat : `${flat.slice(0, max - 1).trimEnd()}…`;
}

/** The brand mark as a data URI, for rendering inside generated images. */
export const BRAND_MARK_DATA_URI =
  'data:image/svg+xml;base64,' +
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5a50ee"/><stop offset="1" stop-color="#2c2596"/></linearGradient><linearGradient id="paint" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f6c445"/><stop offset="0.5" stop-color="#ef6a3a"/><stop offset="1" stop-color="#e5578f"/></linearGradient></defs><rect width="64" height="64" rx="15" fill="url(#bg)"/><path d="M10 47c5-1 8-6 13-6s7 5 12 5 7-4 10-6" fill="none" stroke="url(#paint)" stroke-width="7" stroke-linecap="round"/><path d="M53 9 39.5 26" stroke="#fff" stroke-width="5" stroke-linecap="round"/><path d="M38.6 24.2l4.4 3.5-2.6 3.3-4.4-3.5z" fill="#c9c5f7"/><path d="M36 27.5l4.4 3.5c-2.2 4.6-5.6 7.5-10.6 9.1-.9.3-1.6-.6-1.1-1.4 2.7-4.6 4.3-8.2 7.3-11.2z" fill="#f6c445"/></svg>`,
  ).toString('base64');
