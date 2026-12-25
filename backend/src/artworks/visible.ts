import type { Prisma } from '@prisma/client';

/**
 * What everyone may see: published work by open accounts. When an artist's plan has lapsed, the
 * works they have for sale are hidden too; the rest of their portfolio stays.
 */
export const PUBLIC_ARTWORK = {
  status: 'PUBLISHED',
  artist: { isActive: true },
  NOT: { priceFromCents: { not: null }, artist: { sellingPausedAt: { not: null } } },
} satisfies Prisma.ArtworkWhereInput;

export const isPublicArtwork = (a: { status: string; priceFromCents: number | null; artist: { isActive: boolean; sellingPausedAt: Date | null } }) =>
  a.status === 'PUBLISHED' && a.artist.isActive && !(a.priceFromCents !== null && a.artist.sellingPausedAt);
