import { areaOf } from '@/features/address/types';
import type { ArtworkDetail, Listing, ListingType, Me, Profile } from '@/lib/types';
import type { UploadFields } from '../form-state';
import { buildListings } from '../request-body';

/** What is for sale, as far as it is filled in, and what is still missing for the rest. */
function listingsOf(form: UploadFields, stored: Listing[]): { listings: Listing[]; missing: string[] } {
  const none = { ...form, original: { ...form.original, on: false }, prints: { ...form.prints, on: false }, digital: { ...form.digital, on: false } };
  const missing: string[] = [];
  const listings = (['original', 'prints', 'digital'] as const).flatMap((kind) => {
    try {
      return buildListings({ ...none, [kind]: form[kind] });
    } catch (e) {
      missing.push((e as Error).message);
      return [];
    }
  });
  return {
    missing,
    listings: listings.map((l, i) => {
      const before = stored.find((s) => s.id === l.id);
      const type = l.type as ListingType;
      const editionSize = type === 'PRINT' ? ((l.editionSize as number | undefined) ?? null) : 1;
      const soldCount = before?.soldCount ?? 0;
      return {
        id: (l.id as string | undefined) ?? `new-${i}`,
        type,
        name: l.name as string,
        details: (l.details as string | undefined) ?? null,
        priceCents: l.priceCents as number,
        shippingCents: (l.shippingCents as number | undefined) ?? 0,
        editionSize,
        soldCount,
        remaining: editionSize === null ? null : Math.max(0, editionSize - soldCount),
        available: before?.available ?? true,
        commercialLicence: !!l.commercialLicence,
        returnDays: (l.returnDays as number | undefined) ?? null,
      };
    }),
  };
}

/** The artwork page as somebody else would get it, made from the form. */
export function asVisitorsSee(form: UploadFields, { me, profile, stored, locked }: { me: Me; profile?: Profile; stored?: ArtworkDetail; locked: boolean }): { art: ArtworkDetail; missing: string[] } {
  const { listings, missing } = listingsOf(form, stored?.listings ?? []);
  const original = stored?.original ?? (locked ? { size: 0, lockedAt: new Date().toISOString(), isMine: false, sold: false, sharedWithMe: false } : null);
  return {
    missing,
    art: {
      id: stored?.id ?? 'preview',
      slug: stored?.slug ?? 'preview',
      title: form.title.trim() || 'Your title',
      description: form.description.trim() || null,
      category: form.category,
      medium: form.medium.trim() || '—',
      size: form.size.trim() || null,
      year: Number(form.year) || null,
      tags: form.tags.split(',').map((t) => t.trim().toLowerCase().replace(/^#/, '')).filter(Boolean),
      madeHow: form.madeHow,
      aiGenerated: form.aiGenerated,
      licence: form.licence,
      shipsFrom: form.shipsFromPlace ? areaOf(form.shipsFromPlace) : form.shipsFrom || null,
      shippingDays: form.shippingDays || null,
      allowComments: form.allowComments,
      isMature: form.isMature,
      status: 'PUBLISHED',
      publishedAt: null,
      displayAsIs: form.displayAsIs,
      displaySize: form.displaySize,
      displayQuality: form.displayQuality,
      markStrength: form.markStrength,
      markCorner: form.markCorner,
      watermark: form.watermark,
      freeDownload: form.freeDownload && !locked,
      hasDownloadFile: !!stored?.hasDownloadFile,
      original: original && { ...original, isMine: false, sharedWithMe: false },
      isOwner: false,
      images: [],
      artist: {
        id: me.id,
        username: me.username,
        displayName: me.displayName,
        avatarUrl: me.avatarUrl,
        location: profile?.location ?? null,
        commissionsOpen: me.commissionsOpen,
        followerCount: profile?.stats.followers ?? 0,
        isFollowing: false,
        commissionFromCents: profile?.commissions.packages[0]?.priceCents ?? null,
      },
      listings,
      likeCount: stored?.likeCount ?? 0,
      saveCount: stored?.saveCount ?? 0,
      commentCount: stored?.commentCount ?? 0,
      liked: false,
      saved: false,
      moreFromArtist: [],
    },
  };
}
