import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Artwork, MadeHow } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { FreePlanService } from '../plans/free-plan.service';
import { PlansService } from '../plans/plans.service';
import { StorageService } from '../storage/storage.service';
import { assertImage, EXT_FOR, MIME_FOR } from '../storage/image.util';
import { can, type AuthUser } from '../common/interfaces/auth-user.interface';
import { paginate, skipTake } from '../common/utils/pagination';
import { plainText } from '../common/utils/sanitize';
import { slugify, uniqueSlug } from '../common/utils/slugify';
import { shipsFromColumns } from '../places/address';
import { RealtimeService } from '../realtime/realtime.service';
import { SearchService, type SearchScores } from '../search/search.service';
import { removePrivateData } from '../storage/private-data.util';
import { ArtworkPicturesService, canAdjust } from './artwork-pictures.service';
import { ArtworkReviewService } from './artwork-review.service';
import { LikeNoticesService } from './like-notices.service';
import {
  artistSummarySelect,
  artworkCardInclude,
  isAvailable,
  lowestAvailablePrice,
  NOBODY,
  toArtworkCard,
} from './artwork.mapper';
import type {
  CreateArtworkDto,
  ExploreQueryDto,
  ListingInputDto,
  MyArtworksQueryDto,
  UpdateArtworkDto,
} from './dto/artwork.dto';
import { isPublicArtwork, PUBLIC_ARTWORK } from './visible';
import { TtlCache } from '../common/utils/ttl-cache';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Injectable()
export class ArtworksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly realtime: RealtimeService,
    private readonly search: SearchService,
    private readonly likeNotices: LikeNoticesService,
    private readonly pictures: ArtworkPicturesService,
    private readonly plans: PlansService,
    private readonly freePlan: FreePlanService,
    private readonly review: ArtworkReviewService,
  ) {}

  /** Visibility rule for anything shown publicly. */
  private publicWhere(viewer?: AuthUser, includeMature = false): Prisma.ArtworkWhereInput {
    return {
      ...PUBLIC_ARTWORK,
      // Mature work stays hidden unless a signed-in viewer opts in (community guidelines).
      ...(includeMature && viewer ? {} : { isMature: false }),
    };
  }

  // ───────────── Public reads ─────────────

  async explore(q: ExploreQueryDto, viewer?: AuthUser) {
    const and: Prisma.ArtworkWhereInput[] = [this.publicWhere(viewer, q.mature)];
    if (q.category) and.push({ category: q.category });
    if (q.tag) and.push({ tags: { has: q.tag.toLowerCase() } });
    if (q.commissionsOpen) and.push({ artist: { commissionsOpen: true, sellingPausedAt: null } });
    if (q.type || q.maxPriceCents !== undefined) {
      and.push({
        listings: {
          some: {
            isActive: true,
            ...(q.type ? { type: q.type } : {}),
            ...(q.maxPriceCents !== undefined ? { priceCents: { lte: q.maxPriceCents } } : {}),
          },
        },
      });
    }
    const matches = q.q ? await this.search.artworks(q.q) : null;
    if (matches) and.push({ id: { in: [...matches.keys()] } });
    if (q.sort === 'price_asc' || q.sort === 'price_desc') and.push({ priceFromCents: { not: null } });

    const orderBy: Prisma.ArtworkOrderByWithRelationInput[] =
      q.sort === 'newest'
        ? [{ publishedAt: 'desc' }]
        : q.sort === 'price_asc'
          ? [{ priceFromCents: 'asc' }, { publishedAt: 'desc' }]
          : q.sort === 'price_desc'
            ? [{ priceFromCents: 'desc' }, { publishedAt: 'desc' }]
            : [{ likes: { _count: 'desc' } }, { publishedAt: 'desc' }];

    const where: Prisma.ArtworkWhereInput = { AND: and };
    if (matches && (q.sort ?? 'relevance') === 'relevance') return this.bestMatches(where, matches, q, viewer);

    const [rows, total] = await Promise.all([
      this.prisma.artwork.findMany({
        where,
        orderBy,
        include: artworkCardInclude(viewer?.id),
        ...skipTake(q.page, q.limit),
      }),
      this.prisma.artwork.count({ where }),
    ]);
    return paginate(rows.map(toArtworkCard), total, q.page, q.limit);
  }

  /** One page of search results, best match first. The order comes from the search, not the database. */
  private async bestMatches(where: Prisma.ArtworkWhereInput, scores: SearchScores, q: ExploreQueryDto, viewer?: AuthUser) {
    const found = await this.prisma.artwork.findMany({ where, select: { id: true }, orderBy: { publishedAt: 'desc' } });
    const ranked = found.sort((a, b) => (scores.get(b.id) ?? 0) - (scores.get(a.id) ?? 0));
    const { skip, take } = skipTake(q.page, q.limit);
    const ids = ranked.slice(skip, skip + take).map((a) => a.id);
    const rows = await this.prisma.artwork.findMany({ where: { id: { in: ids } }, include: artworkCardInclude(viewer?.id) });
    const cards = ids.map((id) => rows.find((r) => r.id === id)).filter((r) => r !== undefined);
    return paginate(cards.map(toArtworkCard), ranked.length, q.page, q.limit);
  }

  /** Most-liked work in the last 7 days, topped up with all-time favourites if the week is quiet. */
  /** The home page's trending row for signed-out visitors: same for everyone, so cached for a minute. */
  private readonly anonTrending = new TtlCache<ReturnType<typeof toArtworkCard>[]>(60_000, 10);

  async trending(limit: number, viewer?: AuthUser) {
    // Signed-in viewers see their own likes/saves and mature settings, so they're never cached.
    if (!viewer) return this.anonTrending.get(String(limit), () => this.loadTrending(limit));
    return this.loadTrending(limit, viewer);
  }

  private async loadTrending(limit: number, viewer?: AuthUser) {
    const since = new Date(Date.now() - 7 * 86_400_000);
    const top = await this.prisma.like.groupBy({
      by: ['artworkId'],
      where: { createdAt: { gte: since }, artwork: this.publicWhere(viewer) },
      _count: { artworkId: true },
      orderBy: { _count: { artworkId: 'desc' } },
      take: limit,
    });
    const ids = top.map((t) => t.artworkId);
    const rows = await this.prisma.artwork.findMany({
      where: { id: { in: ids } },
      include: artworkCardInclude(viewer?.id),
    });
    const ordered = ids.map((id) => rows.find((r) => r.id === id)).filter((r) => r !== undefined);
    if (ordered.length < limit) {
      const extra = await this.prisma.artwork.findMany({
        where: { AND: [this.publicWhere(viewer), { id: { notIn: ids } }] },
        orderBy: [{ likes: { _count: 'desc' } }, { publishedAt: 'desc' }],
        include: artworkCardInclude(viewer?.id),
        take: limit - ordered.length,
      });
      ordered.push(...extra);
    }
    return ordered.map(toArtworkCard);
  }

  async detail(idOrSlug: string, viewer?: AuthUser) {
    const where = UUID_RE.test(idOrSlug) ? { id: idOrSlug } : { slug: idOrSlug.toLowerCase() };
    const viewerId = viewer?.id ?? NOBODY;
    const artwork = await this.prisma.artwork.findUnique({
      where,
      include: {
        artist: {
          select: {
            ...artistSummarySelect,
            isActive: true,
            sellingPausedAt: true,
            _count: { select: { followers: true } },
            followers: { where: { followerId: viewerId }, select: { followerId: true } },
            commissionPackages: {
              where: { isActive: true },
              orderBy: { priceCents: 'asc' },
              take: 1,
              select: { priceCents: true },
            },
          },
        },
        images: { orderBy: { position: 'asc' }, select: { id: true, url: true, width: true, height: true, masterPath: true, rendition: true } },
        listings: { where: { isActive: true }, orderBy: [{ position: 'asc' }, { priceCents: 'asc' }] },
        _count: { select: { likes: true, saves: true, comments: { where: { isHidden: false } } } },
        likes: { where: { userId: viewerId }, select: { userId: true } },
        saves: { where: { userId: viewerId }, select: { userId: true } },
        original: {
          select: {
            ownerId: true, size: true, createdAt: true,
            transfers: { where: { status: { in: ['WAITING', 'OFFERED'] } }, select: { id: true } },
            viewers: { where: { userId: viewerId }, select: { userId: true } },
          },
        },
      },
    });
    if (!artwork) throw new NotFoundException('Artwork not found');

    const isOwner = viewer?.id === artwork.artistId;
    const staff = can(viewer, 'artworks');
    const visible = isPublicArtwork(artwork);
    // Who bought it, or was let in, still finds it after the artist took it offline.
    const holds = !!viewer && (artwork.original?.ownerId === viewer.id || !!artwork.original?.viewers.length);
    if (!visible && !isOwner && !staff && !holds) throw new NotFoundException('Artwork not found');
    if (artwork.isMature && !viewer && !isOwner) {
      // Mature work needs a signed-in viewer; the client shows a sign-in prompt.
      throw new ForbiddenException('This work is marked mature. Log in to view it.');
    }

    const more = await this.prisma.artwork.findMany({
      where: { AND: [this.publicWhere(viewer), { artistId: artwork.artistId, id: { not: artwork.id } }] },
      orderBy: { publishedAt: 'desc' },
      take: 4,
      include: artworkCardInclude(viewer?.id),
    });

    const { artist, listings, _count, likes, saves, original, downloadPath, images, approvedAt, submittedAt, reviewNote, waitingFor, aiPercent: _aiPercent, aiCheckedAt: _aiCheckedAt, shipsFromPlace, ...rest } = artwork;
    return {
      ...rest,
      // The full address is nobody else's business: visitors get the area in `shipsFrom`.
      ...(isOwner ? { shipsFromPlace, approvedAt, submittedAt, waitingFor: artwork.status === 'PENDING' ? waitingFor : null, reviewNote: artwork.status === 'DRAFT' ? reviewNote : null } : {}),
      // The full photo's path stays on the server.
      images: images.map(({ masterPath, rendition, ...i }) => ({ ...i, ...(isOwner ? { adjustable: canAdjust({ masterPath, rendition }) } : {}) })),
      hasDownloadFile: Boolean(downloadPath),
      /** The full-size file is locked with a key we don't have. */
      original: original && {
        size: original.size,
        lockedAt: original.createdAt,
        isMine: original.ownerId === viewer?.id,
        /** Bought, or on its way to a buyer. */
        sold: original.ownerId !== artwork.artistId || original.transfers.length > 0,
        sharedWithMe: original.viewers.length > 0,
      },
      isOwner,
      artist: {
        id: artist.id,
        username: artist.username,
        displayName: artist.displayName,
        avatarUrl: artist.avatarUrl,
        location: artist.location,
        commissionsOpen: artist.commissionsOpen && !artist.sellingPausedAt,
        followerCount: artist._count.followers,
        isFollowing: artist.followers.length > 0,
        commissionFromCents: artist.commissionPackages[0]?.priceCents ?? null,
      },
      listings: listings.map((l) => ({
        id: l.id,
        type: l.type,
        name: l.name,
        details: l.details,
        priceCents: l.priceCents,
        shippingCents: l.shippingCents,
        editionSize: l.editionSize,
        soldCount: l.soldCount,
        remaining: l.editionSize === null ? null : Math.max(0, l.editionSize - l.soldCount),
        available: isAvailable(l),
        commercialLicence: l.commercialLicence,
        returnDays: l.returnDays,
      })),
      likeCount: _count.likes,
      saveCount: _count.saves,
      commentCount: _count.comments,
      liked: likes.length > 0,
      saved: saves.length > 0,
      moreFromArtist: more.map(toArtworkCard),
    };
  }

  // ───────────── Artist writes ─────────────

  async create(user: AuthUser, dto: CreateArtworkDto) {
    this.validateListings(dto.listings ?? [], dto.madeHow === 'BY_HAND');
    if ((dto.listings?.length ?? 0) > 0 && !user.adultConfirmed) {
      throw new ForbiddenException('Confirm you are 18 or older before offering work for sale');
    }
    const slug = await uniqueSlug(slugify(dto.title), async (s) =>
      Boolean(await this.prisma.artwork.findUnique({ where: { slug: s }, select: { id: true } })),
    );
    const listings = dto.listings ?? [];
    const artwork = await this.prisma.$transaction(async (tx) => {
      await this.plans.assertRoom(tx, user.id);
      return tx.artwork.create({
        data: {
          slug,
          artistId: user.id,
          title: dto.title,
          description: dto.description ? plainText(dto.description) : null,
          category: dto.category,
          medium: dto.medium,
          size: dto.size,
          year: dto.year,
          tags: dto.tags ?? [],
          madeHow: dto.madeHow,
          ...this.origin(dto.madeHow, dto.aiGenerated),
          licence: dto.licence ?? 'PERSONAL',
          ...shipsFromColumns(dto),
          shippingDays: dto.shippingDays,
          allowComments: dto.allowComments ?? true,
          isMature: dto.isMature ?? false,
          displayAsIs: dto.displayAsIs,
          displaySize: dto.displaySize,
          displayQuality: dto.displayQuality,
          markStrength: dto.markStrength,
          markCorner: dto.markCorner,
          watermark: dto.watermark,
          freeDownload: dto.freeDownload,
          status: 'DRAFT',
          priceFromCents: lowestAvailablePrice(
            listings.map((l) => ({ ...l, isActive: true, soldCount: 0, editionSize: this.editionFor(l) })),
          ),
          listings: {
            create: listings.map((l, i) => this.listingData(l, i)),
          },
        },
      });
    });
    return this.detail(artwork.id, user);
  }

  async update(user: AuthUser, id: string, dto: UpdateArtworkDto) {
    const artwork = await this.ownArtwork(user, id);
    if (artwork.aiGenerated && dto.aiGenerated === false && !dto.humanMadeConfirmed) {
      throw new BadRequestException('You must confirm you made this work yourself and it is not AI-generated');
    }
    if (dto.listings) {
      const byHand = (dto.madeHow ?? artwork.madeHow) === 'BY_HAND';
      this.validateListings(dto.listings, byHand, artwork.madeHow === 'BY_HAND');
      if (dto.listings.length > 0 && !user.adultConfirmed) {
        throw new ForbiddenException('Confirm you are 18 or older before offering work for sale');
      }
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.artwork.update({
        where: { id },
        data: {
          title: dto.title,
          description: dto.description === undefined ? undefined : plainText(dto.description),
          category: dto.category,
          medium: dto.medium,
          size: dto.size,
          year: dto.year,
          tags: dto.tags,
          madeHow: dto.madeHow,
          ...this.origin(dto.madeHow ?? artwork.madeHow, dto.aiGenerated ?? artwork.aiGenerated, artwork.humanMadeConfirmedAt),
          licence: dto.licence,
          ...shipsFromColumns(dto, artwork.shipsFrom),
          shippingDays: dto.shippingDays,
          allowComments: dto.allowComments,
          isMature: dto.isMature,
          displayAsIs: dto.displayAsIs,
          displaySize: dto.displaySize,
          displayQuality: dto.displayQuality,
          markStrength: dto.markStrength,
          markCorner: dto.markCorner,
          watermark: dto.watermark,
          freeDownload: dto.freeDownload,
        },
      });

      if (dto.listings) {
        // Prices named for one buyer are not part of this form.
        const existing = await tx.listing.findMany({ where: { artworkId: id, reservedForId: null } });
        const original = await tx.original.findUnique({ where: { artworkId: id }, include: { transfers: { where: { status: { in: ['WAITING', 'OFFERED'] } }, select: { id: true } } } });
        const sold = !!original && (original.ownerId !== user.id || original.transfers.length > 0);
        const oneOwner = (l: ListingInputDto, soldCount: number) => (l.type === 'DIGITAL' && original ? { editionSize: soldCount + (sold ? 0 : 1) } : {});
        const keep = new Set(dto.listings.map((l) => l.id).filter(Boolean));
        for (const old of existing.filter((l) => !keep.has(l.id))) {
          // Sold listings must survive for order history; unsold ones can simply go.
          const ordered = await tx.orderItem.count({ where: { listingId: old.id } });
          if (ordered > 0) await tx.listing.update({ where: { id: old.id }, data: { isActive: false } });
          else await tx.listing.delete({ where: { id: old.id } });
        }
        for (const [i, l] of dto.listings.entries()) {
          if (l.id) {
            const current = existing.find((e) => e.id === l.id);
            if (!current) throw new BadRequestException('Unknown listing id');
            const edition = this.editionFor(l);
            if (edition !== null && edition < current.soldCount) {
              throw new BadRequestException(`"${l.name}" has already sold ${current.soldCount}; the edition can't be smaller`);
            }
            await tx.listing.update({ where: { id: l.id }, data: { ...this.listingData(l, i), ...oneOwner(l, current.soldCount), isActive: true } });
          } else {
            if (l.type === 'DIGITAL' && sold) throw new BadRequestException('The digital original of this artwork is already sold');
            await tx.listing.create({ data: { ...this.listingData(l, i), ...oneOwner(l, 0), artworkId: id } });
          }
        }
      }
      await this.refreshPrice(id, tx);
    });

    // Also when a paid download is switched on or off: its preview is smaller and marked.
    await this.pictures.refresh(id);
    if (artwork.status === 'PUBLISHED' || artwork.status === 'PENDING') await this.assertPublishable(id);
    await this.review.settle(id);
    return this.detail(id, user);
  }

  async addImages(user: AuthUser, id: string, files: Express.Multer.File[]) {
    await this.ownArtwork(user, id);
    await this.assertUnsold(id);
    try {
      await this.pictures.add(id, files);
    } finally {
      // Also when only some of them were stored.
      await this.review.picturesChanged(id);
    }
    return this.detail(id, user);
  }

  /** Replaces the private full-size file buyers receive for a digital download. */
  async setDownloadFile(user: AuthUser, id: string, file: Express.Multer.File) {
    const artwork = await this.ownArtwork(user, id);
    const kind = assertImage(file);
    const stored = await this.storage.upload('downloads', EXT_FOR[kind], await removePrivateData(file.buffer, kind), MIME_FOR[kind]);
    await this.prisma.artwork.update({ where: { id }, data: { downloadPath: stored.path } });
    await this.storage.remove([artwork.downloadPath]);
    return { ok: true };
  }

  async removeImage(user: AuthUser, id: string, imageId: string) {
    const artwork = await this.ownArtwork(user, id);
    await this.assertUnsold(id);
    const image = await this.prisma.artworkImage.findFirst({ where: { id: imageId, artworkId: id } });
    if (!image) throw new NotFoundException('Image not found');
    const count = await this.prisma.artworkImage.count({ where: { artworkId: id } });
    if ((artwork.status === 'PUBLISHED' || artwork.status === 'PENDING') && count <= 1) {
      throw new BadRequestException('A published artwork needs at least one image. Add another first.');
    }
    await this.prisma.artworkImage.delete({ where: { id: imageId } });
    await this.storage.remove([image.path, image.masterPath]);
    return this.detail(id, user);
  }

  async makeCover(user: AuthUser, id: string, imageId: string) {
    await this.ownArtwork(user, id);
    const images = await this.prisma.artworkImage.findMany({ where: { artworkId: id }, orderBy: { position: 'asc' } });
    if (!images.some((i) => i.id === imageId)) throw new NotFoundException('Image not found');
    const ordered = [images.find((i) => i.id === imageId)!, ...images.filter((i) => i.id !== imageId)];
    await this.prisma.$transaction(
      ordered.map((img, position) => this.prisma.artworkImage.update({ where: { id: img.id }, data: { position } })),
    );
    return this.detail(id, user);
  }

  /** Makes it public. When it has to be checked first, the status is PENDING. */
  async publish(user: AuthUser, id: string) {
    const artwork = await this.ownArtwork(user, id);
    if (artwork.status === 'REMOVED') throw new ForbiddenException('This work was removed by moderation and cannot be republished');
    await this.plans.assertCanPublish(artwork);
    await this.assertPublishable(id);
    await this.review.publish(artwork);
    return this.detail(id, user);
  }

  async unpublish(user: AuthUser, id: string) {
    const artwork = await this.ownArtwork(user, id);
    if (artwork.status !== 'PUBLISHED' && artwork.status !== 'PENDING') return this.detail(id, user);
    await this.prisma.artwork.update({ where: { id }, data: { status: 'DRAFT', waitingFor: null } });
    await this.pictures.refresh(id);
    if (artwork.status === 'PENDING') this.realtime.staffChanged('artworks');
    return this.detail(id, user);
  }

  async remove(user: AuthUser, id: string) {
    const artwork = await this.ownArtwork(user, id);
    await this.assertUnsold(id);
    const original = await this.prisma.original.findUnique({ where: { artworkId: id }, select: { path: true } });
    const images = await this.prisma.artworkImage.findMany({ where: { artworkId: id }, select: { path: true, masterPath: true } });
    // Listings referenced by orders keep the order rows intact via SetNull; snapshots hold the details.
    await this.prisma.artwork.delete({ where: { id } });
    await this.freePlan.afterDelete(user.id);
    if (artwork.status === 'PENDING') this.realtime.staffChanged('artworks');
    await this.storage.remove([...images.flatMap((i) => [i.path, i.masterPath]), artwork.downloadPath, original?.path]);
    return { id, title: artwork.title, deleted: true };
  }

  async mine(user: AuthUser, q: MyArtworksQueryDto) {
    const where: Prisma.ArtworkWhereInput = { artistId: user.id, ...(q.status ? { status: q.status } : {}) };
    const [rows, total] = await Promise.all([
      this.prisma.artwork.findMany({
        where,
        orderBy: { updatedAt: 'desc' },
        include: artworkCardInclude(user.id),
        ...skipTake(q.page, q.limit),
      }),
      this.prisma.artwork.count({ where }),
    ]);
    return paginate(rows.map(toArtworkCard), total, q.page, q.limit);
  }

  // ───────────── Likes & saves ─────────────

  async setLike(user: AuthUser, id: string, on: boolean) {
    const artwork = await this.visibleArtwork(id, user);
    const like = { userId: user.id, artworkId: id };
    const { count: changed } = on
      ? await this.prisma.like.createMany({ data: [like], skipDuplicates: true })
      : await this.prisma.like.deleteMany({ where: like });
    if (changed) await this.likeNotices.changed(user, artwork, on);
    const likeCount = await this.prisma.like.count({ where: { artworkId: id } });
    return { liked: on, likeCount };
  }

  async setSave(user: AuthUser, id: string, on: boolean) {
    await this.visibleArtwork(id, user);
    if (on) {
      await this.prisma.save.upsert({
        where: { userId_artworkId: { userId: user.id, artworkId: id } },
        update: {},
        create: { userId: user.id, artworkId: id },
      });
    } else {
      await this.prisma.save.deleteMany({ where: { userId: user.id, artworkId: id } });
    }
    return { saved: on };
  }

  async saved(user: AuthUser, page: number, limit: number) {
    const where: Prisma.ArtworkWhereInput = { AND: [this.publicWhere(user, true), { saves: { some: { userId: user.id } } }] };
    const [rows, total] = await Promise.all([
      this.prisma.artwork.findMany({
        where,
        orderBy: { publishedAt: 'desc' },
        include: artworkCardInclude(user.id),
        ...skipTake(page, limit),
      }),
      this.prisma.artwork.count({ where }),
    ]);
    return paginate(rows.map(toArtworkCard), total, page, limit);
  }

  // ───────────── Digital downloads ─────────────

  /** Released only to buyers with a paid, unrefunded digital purchase (or the artist). */
  async download(user: AuthUser, id: string) {
    const artwork = await this.prisma.artwork.findUnique({ where: { id }, select: { id: true, slug: true, artistId: true, downloadPath: true } });
    if (!artwork || !artwork.downloadPath) throw new NotFoundException('No download is available for this artwork');
    if (artwork.artistId !== user.id) {
      const item = await this.prisma.orderItem.findFirst({
        where: {
          artworkId: id,
          type: 'DIGITAL',
          order: { buyerId: user.id, status: { in: ['PAID', 'SHIPPED', 'DELIVERED', 'COMPLETED'] } },
        },
      });
      if (!item) throw new ForbiddenException('Buy the digital download to get the full-size file');
      if (!item.downloadedAt) {
        await this.prisma.orderItem.update({ where: { id: item.id }, data: { downloadedAt: new Date() } });
      }
    }
    const file = await this.pictures.readForBuyer(artwork.downloadPath);
    const ext = artwork.downloadPath.split('.').pop() ?? 'jpg';
    return { file, filename: `${artwork.slug}.${ext}` };
  }

  // ───────────── Helpers ─────────────

  async refreshPrice(artworkId: string, tx: Prisma.TransactionClient = this.prisma) {
    const listings = await tx.listing.findMany({ where: { artworkId } });
    await tx.artwork.update({ where: { id: artworkId }, data: { priceFromCents: lowestAvailablePrice(listings) } });
  }

  /** The buyer compares the original with these pictures, so they stay as they were when it was sold. */
  private async assertUnsold(id: string) {
    const original = await this.prisma.original.findUnique({
      where: { artworkId: id },
      select: { ownerId: true, artwork: { select: { artistId: true } }, transfers: { where: { status: { in: ['WAITING', 'OFFERED'] } }, select: { id: true } } },
    });
    if (original && (original.ownerId !== original.artwork?.artistId || original.transfers.length)) {
      throw new ForbiddenException('Someone has bought the original of this artwork, so it can’t be deleted and its pictures can’t change');
    }
  }

  private async assertPublishable(id: string) {
    const artwork = await this.prisma.artwork.findUniqueOrThrow({
      where: { id },
      include: { _count: { select: { images: true } }, listings: { where: { isActive: true } }, original: { select: { id: true } } },
    });
    if (artwork._count.images === 0) throw new BadRequestException('Add at least one image before publishing');
    // Digital work published before originals were locked stays as it is.
    const needsOriginal = artwork.listings.some((l) => l.type === 'DIGITAL') || (artwork.madeHow === 'DIGITAL_BY_ME' && !artwork.publishedAt);
    if (needsOriginal && !artwork.original && !artwork.downloadPath) {
      throw new BadRequestException('Digital work needs its original file, locked with your key. If you don’t see where to add it, update the Tulio app.');
    }
  }

  /** The two answers about how it was made. Work made by hand is never AI-generated. */
  private origin(madeHow: MadeHow, ai = false, confirmedAt: Date | null = null) {
    const aiGenerated = madeHow === 'DIGITAL_BY_ME' && ai;
    return { aiGenerated, humanMadeConfirmedAt: aiGenerated ? null : (confirmedAt ?? new Date()) };
  }

  private editionFor(l: ListingInputDto): number | null {
    if (l.type === 'ORIGINAL') return 1;
    if (l.type === 'DIGITAL') return null;
    return l.editionSize ?? null;
  }

  private listingData(l: ListingInputDto, position: number) {
    return {
      type: l.type,
      name: l.name,
      details: l.details ?? null,
      priceCents: l.priceCents,
      shippingCents: l.type === 'DIGITAL' ? 0 : (l.shippingCents ?? 0),
      editionSize: this.editionFor(l),
      commercialLicence: l.type === 'DIGITAL' ? Boolean(l.commercialLicence) : false,
      returnDays: l.type === 'DIGITAL' ? null : (l.returnDays ?? null),
      position,
    };
  }

  /** `wasByHand`: prints offered before work made by hand was sold as the original only can stay or be switched off. */
  private validateListings(listings: ListingInputDto[], byHand: boolean, wasByHand = false) {
    if (byHand && listings.some((l) => l.type === 'PRINT' && !(l.id && wasByHand))) {
      throw new BadRequestException('Work made by hand is sold as the original only. Switch “Prints” off.');
    }
    if (listings.filter((l) => l.type === 'ORIGINAL').length > 1) {
      throw new BadRequestException('An artwork has only one original');
    }
    if (listings.filter((l) => l.type === 'DIGITAL').length > 1) {
      throw new BadRequestException('Offer at most one digital download per artwork');
    }
  }

  private async ownArtwork(user: AuthUser, id: string): Promise<Artwork> {
    const artwork = await this.prisma.artwork.findUnique({ where: { id } });
    if (!artwork) throw new NotFoundException('Artwork not found');
    if (artwork.artistId !== user.id) throw new ForbiddenException('You can only change your own work');
    return artwork;
  }

  private async visibleArtwork(id: string, viewer: AuthUser) {
    const artwork = await this.prisma.artwork.findFirst({
      where: { id, OR: [PUBLIC_ARTWORK, { artistId: viewer.id }] },
      select: { id: true, artistId: true, title: true, allowComments: true, slug: true },
    });
    if (!artwork) throw new NotFoundException('Artwork not found');
    return artwork;
  }

  /** Used by comments and reports to check an artwork is visible to this viewer. */
  findVisible(id: string, viewer: AuthUser) {
    return this.visibleArtwork(id, viewer);
  }
}
