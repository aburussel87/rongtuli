import { Prisma } from '@prisma/client';

// A UUID that never matches, so "did I like this?" relations can always be included
// (keeps one static payload type instead of conditional includes).
export const NOBODY = '00000000-0000-0000-0000-000000000000';

export const artistSummarySelect = {
  id: true,
  username: true,
  displayName: true,
  avatarUrl: true,
  location: true,
  commissionsOpen: true,
} satisfies Prisma.UserSelect;

export const artworkCardInclude = (viewerId?: string) =>
  ({
    artist: { select: artistSummarySelect },
    images: { orderBy: { position: 'asc' }, take: 1, select: { url: true, width: true, height: true } },
    listings: {
      where: { isActive: true },
      orderBy: [{ position: 'asc' }, { priceCents: 'asc' }],
      select: { id: true, type: true, name: true, details: true, priceCents: true, editionSize: true, soldCount: true },
    },
    _count: { select: { likes: true, comments: { where: { isHidden: false } } } },
    likes: { where: { userId: viewerId ?? NOBODY }, select: { userId: true } },
    saves: { where: { userId: viewerId ?? NOBODY }, select: { userId: true } },
  }) satisfies Prisma.ArtworkInclude;

export type ArtworkCardRow = Prisma.ArtworkGetPayload<{ include: ReturnType<typeof artworkCardInclude> }>;

type ListingLike = { type: string; editionSize: number | null; soldCount: number; priceCents: number };

export const isAvailable = (l: Pick<ListingLike, 'editionSize' | 'soldCount'>) =>
  l.editionSize === null || l.soldCount < l.editionSize;

const TYPE_ORDER = ['ORIGINAL', 'PRINT', 'DIGITAL'];

/** The badge on a card: "Original", "Print", "Digital", "Sold" or "Not for sale". */
export function saleBadge(listings: ListingLike[]): string {
  if (listings.length === 0) return 'Not for sale';
  const available = listings.filter(isAvailable);
  if (available.length === 0) return 'Sold';
  const top = [...available].sort((a, b) => TYPE_ORDER.indexOf(a.type) - TYPE_ORDER.indexOf(b.type))[0];
  return top.type === 'ORIGINAL' ? 'Original' : top.type === 'PRINT' ? 'Print' : 'Digital';
}

export function toArtworkCard(a: ArtworkCardRow) {
  const available = a.listings.filter(isAvailable);
  const primary =
    [...available].sort((x, y) => TYPE_ORDER.indexOf(x.type) - TYPE_ORDER.indexOf(y.type))[0] ?? null;
  return {
    id: a.id,
    slug: a.slug,
    title: a.title,
    description: a.description,
    medium: a.medium,
    size: a.size,
    category: a.category,
    isMature: a.isMature,
    status: a.status,
    aiGenerated: a.aiGenerated,
    /** Why staff didn't approve it. Drafts are only ever in the artist's own lists. */
    reviewNote: a.status === 'DRAFT' ? a.reviewNote : null,
    /** Only ever true in the artist's own lists. */
    hiddenByPlan: a.hiddenByPlan,
    publishedAt: a.publishedAt,
    artist: a.artist,
    image: a.images[0] ?? null,
    priceFromCents: a.priceFromCents,
    badge: saleBadge(a.listings),
    primaryListing: primary && {
      type: primary.type,
      name: primary.name,
      priceCents: primary.priceCents,
      editionSize: primary.editionSize,
    },
    likeCount: a._count.likes,
    commentCount: a._count.comments,
    liked: a.likes.length > 0,
    saved: a.saves.length > 0,
  };
}

export type ArtworkCard = ReturnType<typeof toArtworkCard>;

/** Lowest available price, used to keep artworks.price_from_cents in sync. */
export function lowestAvailablePrice(listings: (ListingLike & { isActive: boolean })[]): number | null {
  const prices = listings.filter((l) => l.isActive && isAvailable(l)).map((l) => l.priceCents);
  return prices.length ? Math.min(...prices) : null;
}
