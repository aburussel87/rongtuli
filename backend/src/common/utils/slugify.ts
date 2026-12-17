import { randomBytes } from 'node:crypto';

/**
 * URL-safe slug. Accents are folded to ASCII; titles in non-Latin scripts (which would
 * otherwise produce an empty slug) fall back to a short random id.
 */
export function slugify(input: string, maxLength = 80): string {
  const slug = input
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLength)
    .replace(/-+$/g, '');
  return slug.length >= 2 ? slug : `art-${randomBytes(4).toString('hex')}`;
}

/** Appends -2, -3, … until `exists` says the slug is free. */
export async function uniqueSlug(base: string, exists: (slug: string) => Promise<boolean>): Promise<string> {
  let candidate = base;
  for (let n = 2; await exists(candidate); n++) {
    candidate = `${base}-${n}`;
    if (n > 200) return `${base}-${randomBytes(3).toString('hex')}`;
  }
  return candidate;
}
