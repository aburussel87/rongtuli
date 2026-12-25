import type { Prisma } from '@prisma/client';

/**
 * What everyone may see: published work by open accounts, without the works an artist on the free
 * plan has no room for.
 */
export const PUBLIC_ARTWORK = {
  status: 'PUBLISHED',
  hiddenByPlan: false,
  artist: { isActive: true },
} satisfies Prisma.ArtworkWhereInput;

export const isPublicArtwork = (a: { status: string; hiddenByPlan: boolean; artist: { isActive: boolean } }) =>
  a.status === 'PUBLISHED' && !a.hiddenByPlan && a.artist.isActive;
