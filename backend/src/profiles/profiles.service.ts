import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PUBLIC_ARTWORK } from '../artworks/visible';
import { PrismaService } from '../database/prisma.service';
import { StorageService } from '../storage/storage.service';
import { assertImage, processPublicImage } from '../storage/image.util';
import { PUBLIC_MEMBER, type AuthUser } from '../common/interfaces/auth-user.interface';
import { paginate, skipTake } from '../common/utils/pagination';
import { plainText } from '../common/utils/sanitize';
import { RealtimeService } from '../realtime/realtime.service';
import { ExperienceService } from '../experience/experience.service';
import { SearchService } from '../search/search.service';
import { artworkCardInclude, toArtworkCard, NOBODY } from '../artworks/artwork.mapper';
import type {
  ArtistsQueryDto,
  ArtistWorksQueryDto,
  CommissionPackageDto,
  UpdateCommissionPackageDto,
  UpdateProfileDto,
} from './dto/profile.dto';

/** Commission statuses that occupy one of the artist's slots. */
export const ACTIVE_COMMISSION: Prisma.CommissionWhereInput['status'] = {
  in: ['ACCEPTED', 'IN_PROGRESS', 'SKETCH_REVIEW', 'COLOUR_PASS', 'FINAL_PREVIEW', 'DISPUTED'],
};

@Injectable()
export class ProfilesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly realtime: RealtimeService,
    private readonly search: SearchService,
    private readonly experience: ExperienceService,
  ) {}

  private async findArtist(username: string) {
    const user = await this.prisma.user.findFirst({ where: { username: username.toLowerCase(), ...PUBLIC_MEMBER } });
    if (!user) throw new NotFoundException('Artist not found');
    return user;
  }

  async profile(username: string, viewer?: AuthUser) {
    const user = await this.findArtist(username);
    const [works, followers, following, sales, rating, isFollowing, packages, activeCommissions, experience] = await Promise.all([
      this.prisma.artwork.count({ where: { ...PUBLIC_ARTWORK, artistId: user.id } }),
      this.prisma.follow.count({ where: { followeeId: user.id } }),
      this.prisma.follow.count({ where: { followerId: user.id } }),
      this.prisma.order.count({ where: { sellerId: user.id, status: { in: ['PAID', 'SHIPPED', 'DELIVERED', 'COMPLETED'] } } }),
      this.prisma.review.aggregate({ where: { artistId: user.id, isHidden: false }, _avg: { rating: true }, _count: true }),
      this.prisma.follow.findUnique({
        where: { followerId_followeeId: { followerId: viewer?.id ?? NOBODY, followeeId: user.id } },
      }),
      this.packages(user.id),
      this.prisma.commission.count({ where: { artistId: user.id, status: ACTIVE_COMMISSION } }),
      this.experience.of(user.id),
    ]);

    if (viewer?.id !== user.id) this.recordView(user.id);

    return {
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      bio: user.bio,
      location: user.location,
      avatarUrl: user.avatarUrl,
      bannerUrl: user.bannerUrl,
      joinedAt: user.createdAt,
      isMe: viewer?.id === user.id,
      isFollowing: Boolean(isFollowing),
      stats: {
        works,
        followers,
        following,
        sales,
        rating: rating._avg.rating ? Math.round(rating._avg.rating * 10) / 10 : null,
        reviewCount: rating._count,
      },
      /** From finished jobs and commissions. */
      experience,
      commissions: {
        open: user.commissionsOpen && !user.sellingPausedAt,
        slots: user.commissionSlots,
        slotsLeft: Math.max(0, user.commissionSlots - activeCommissions),
        replyDays: user.commissionReplyDays,
        packages,
      },
    };
  }

  async artistWorks(username: string, q: ArtistWorksQueryDto, viewer?: AuthUser) {
    const user = await this.findArtist(username);
    const where: Prisma.ArtworkWhereInput = {
      artistId: user.id,
      // The artist still sees their own paused works.
      ...(viewer?.id === user.id ? { status: 'PUBLISHED' as const } : PUBLIC_ARTWORK),
      ...(viewer ? {} : { isMature: false }),
      ...(q.tab === 'for-sale' ? { priceFromCents: { not: null } } : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.artwork.findMany({
        where,
        orderBy: { publishedAt: 'desc' },
        include: artworkCardInclude(viewer?.id),
        ...skipTake(q.page, q.limit),
      }),
      this.prisma.artwork.count({ where }),
    ]);
    return paginate(rows.map(toArtworkCard), total, q.page, q.limit);
  }

  async reviews(username: string, page: number, limit: number) {
    const user = await this.findArtist(username);
    const where = { artistId: user.id, isHidden: false };
    const [rows, total] = await Promise.all([
      this.prisma.review.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        ...skipTake(page, limit),
        select: {
          id: true,
          rating: true,
          body: true,
          kind: true,
          createdAt: true,
          author: { select: { username: true, displayName: true, avatarUrl: true } },
        },
      }),
      this.prisma.review.count({ where }),
    ]);
    return paginate(rows, total, page, limit);
  }

  /** Artists directory: used by "Open for commissions" and search. */
  async list(q: ArtistsQueryDto, viewer?: AuthUser) {
    const where: Prisma.UserWhereInput = {
      ...PUBLIC_MEMBER,
      artworks: { some: { status: 'PUBLISHED' } },
      ...(q.commissionsOpen ? { commissionsOpen: true, sellingPausedAt: null } : {}),
      ...(q.q ? { id: { in: [...(await this.search.people(q.q, { withLocation: true })).keys()] } } : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        orderBy: [{ followers: { _count: 'desc' } }, { createdAt: 'asc' }],
        ...skipTake(q.page, q.limit),
        select: {
          id: true,
          username: true,
          displayName: true,
          avatarUrl: true,
          location: true,
          bio: true,
          commissionsOpen: true,
          _count: { select: { followers: true } },
          followers: { where: { followerId: viewer?.id ?? NOBODY }, select: { followerId: true } },
          artworks: {
            where: { ...PUBLIC_ARTWORK, isMature: false },
            orderBy: { publishedAt: 'desc' },
            take: 3,
            select: { slug: true, images: { take: 1, orderBy: { position: 'asc' }, select: { url: true } } },
          },
        },
      }),
      this.prisma.user.count({ where }),
    ]);
    return paginate(
      rows.map(({ _count, followers, artworks, ...u }) => ({
        ...u,
        followerCount: _count.followers,
        isFollowing: followers.length > 0,
        previews: artworks.map((a) => ({ slug: a.slug, url: a.images[0]?.url ?? null })),
      })),
      total,
      q.page,
      q.limit,
    );
  }

  /** "Artists to follow": popular artists the viewer doesn't follow yet. */
  async suggestions(viewer?: AuthUser) {
    const followed = viewer
      ? (await this.prisma.follow.findMany({ where: { followerId: viewer.id }, select: { followeeId: true } })).map(
          (f) => f.followeeId,
        )
      : [];
    return this.prisma.user.findMany({
      where: {
        ...PUBLIC_MEMBER,
        id: { notIn: [...followed, ...(viewer ? [viewer.id] : [])] },
        artworks: { some: { status: 'PUBLISHED' } },
      },
      orderBy: { followers: { _count: 'desc' } },
      take: 4,
      select: { id: true, username: true, displayName: true, avatarUrl: true, location: true, bio: true, commissionsOpen: true },
    });
  }

  async follow(user: AuthUser, username: string, on: boolean) {
    const target = await this.findArtist(username);
    if (target.id === user.id) throw new BadRequestException("You can't follow yourself");
    if (on) {
      const existing = await this.prisma.follow.findUnique({
        where: { followerId_followeeId: { followerId: user.id, followeeId: target.id } },
      });
      if (!existing) {
        await this.prisma.follow.create({ data: { followerId: user.id, followeeId: target.id } });
        await this.realtime.notify(
          target.id,
          { text: `${user.displayName} started following you`, link: `/@${user.username}` },
          user.id,
        );
      }
    } else {
      await this.prisma.follow.deleteMany({ where: { followerId: user.id, followeeId: target.id } });
    }
    const followers = await this.prisma.follow.count({ where: { followeeId: target.id } });
    return { following: on, followers };
  }

  async followingList(user: AuthUser) {
    const rows = await this.prisma.follow.findMany({
      where: { followerId: user.id },
      orderBy: { createdAt: 'desc' },
      select: {
        followee: {
          select: { id: true, username: true, displayName: true, avatarUrl: true, location: true, commissionsOpen: true },
        },
      },
    });
    return rows.map((r) => r.followee);
  }

  // ───────────── Own profile ─────────────

  async myProfile(user: AuthUser) {
    const me = await this.prisma.user.findUniqueOrThrow({
      where: { id: user.id },
      select: {
        id: true,
        email: true,
        username: true,
        displayName: true,
        bio: true,
        location: true,
        avatarUrl: true,
        bannerUrl: true,
        role: true,
        adultConfirmedAt: true,
        commissionsOpen: true,
        commissionSlots: true,
        commissionReplyDays: true,
        createdAt: true,
      },
    });
    return { ...me, packages: await this.packages(user.id, true) };
  }

  async updateProfile(user: AuthUser, dto: UpdateProfileDto) {
    if (dto.commissionsOpen) {
      if (!user.adultConfirmed) throw new ForbiddenException('Confirm you are 18 or older before taking commissions');
      const active = await this.prisma.commissionPackage.count({ where: { artistId: user.id, isActive: true } });
      if (active === 0) throw new BadRequestException('Add at least one commission package before opening commissions');
    }
    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        displayName: dto.displayName,
        bio: dto.bio === undefined ? undefined : plainText(dto.bio) || null,
        location: dto.location === undefined ? undefined : dto.location || null,
        commissionsOpen: dto.commissionsOpen,
        commissionSlots: dto.commissionSlots,
        commissionReplyDays: dto.commissionReplyDays,
      },
    });
    return this.myProfile(user);
  }

  async setImage(user: AuthUser, kind: 'avatar' | 'banner', file: Express.Multer.File) {
    assertImage(file);
    const img = await processPublicImage(file.buffer, { maxSize: kind === 'avatar' ? 400 : 2000 });
    const stored = await this.storage.upload(kind === 'avatar' ? 'avatars' : 'banners', img.ext, img.buffer, img.contentType);
    const current = await this.prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    await this.prisma.user.update({
      where: { id: user.id },
      data: kind === 'avatar'
        ? { avatarUrl: stored.publicUrl, avatarPath: stored.path }
        : { bannerUrl: stored.publicUrl, bannerPath: stored.path },
    });
    await this.storage.remove([kind === 'avatar' ? current.avatarPath : current.bannerPath]);
    return this.myProfile(user);
  }

  /**
   * Closing an account (Terms: "You can close your own account at any time"). Work is unpublished
   * straight away; order and payment records stay for the retention period in the privacy policy.
   */
  async closeAccount(user: AuthUser) {
    if (user.role !== 'USER') throw new ForbiddenException('Staff accounts are managed in the admin panel');
    const open = await this.prisma.order.count({
      where: { OR: [{ sellerId: user.id }, { buyerId: user.id }], status: { in: ['PAID', 'SHIPPED', 'DELIVERED'] } },
    });
    const commissions = await this.prisma.commission.count({
      where: { OR: [{ artistId: user.id }, { buyerId: user.id }], status: ACTIVE_COMMISSION },
    });
    if (open + commissions > 0) {
      throw new ConflictException('Finish or cancel your open orders and commissions before closing your account');
    }
    await this.prisma.$transaction([
      this.prisma.artwork.updateMany({ where: { artistId: user.id, status: { in: ['PUBLISHED', 'PENDING'] } }, data: { status: 'DRAFT' } }),
      // Where they live isn't part of any order record.
      this.prisma.artwork.updateMany({ where: { artistId: user.id }, data: { shipsFromPlace: Prisma.DbNull } }),
      this.prisma.user.update({ where: { id: user.id }, data: { isActive: false, commissionsOpen: false } }),
      this.prisma.cartItem.deleteMany({ where: { userId: user.id } }),
      this.prisma.session.deleteMany({ where: { userId: user.id } }),
    ]);
    await this.realtime.disconnectUser(user.id);
    return { ok: true };
  }

  // ───────────── Commission packages ─────────────

  packages(artistId: string, includeInactive = false) {
    return this.prisma.commissionPackage.findMany({
      where: { artistId, ...(includeInactive ? {} : { isActive: true }) },
      orderBy: [{ position: 'asc' }, { priceCents: 'asc' }],
      select: { id: true, name: true, description: true, priceCents: true, turnaroundDays: true, isActive: true },
    });
  }

  async createPackage(user: AuthUser, dto: CommissionPackageDto) {
    const count = await this.prisma.commissionPackage.count({ where: { artistId: user.id } });
    if (count >= 8) throw new BadRequestException('You can have at most 8 packages');
    await this.prisma.commissionPackage.create({ data: { ...dto, artistId: user.id, position: count } });
    return this.packages(user.id, true);
  }

  async updatePackage(user: AuthUser, id: string, dto: UpdateCommissionPackageDto) {
    await this.ownPackage(user, id);
    await this.prisma.commissionPackage.update({ where: { id }, data: dto });
    return this.packages(user.id, true);
  }

  async removePackage(user: AuthUser, id: string) {
    await this.ownPackage(user, id);
    // Past commissions keep their package name snapshot; the FK is SetNull.
    await this.prisma.commissionPackage.delete({ where: { id } });
    const remaining = await this.prisma.commissionPackage.count({ where: { artistId: user.id, isActive: true } });
    if (remaining === 0) await this.prisma.user.update({ where: { id: user.id }, data: { commissionsOpen: false } });
    return this.packages(user.id, true);
  }

  private async ownPackage(user: AuthUser, id: string) {
    const pkg = await this.prisma.commissionPackage.findUnique({ where: { id } });
    if (!pkg || pkg.artistId !== user.id) throw new NotFoundException('Package not found');
    return pkg;
  }

  /** Daily view counter for the studio's "Profile views, 30 days"; fire-and-forget. */
  private recordView(artistId: string) {
    const day = new Date(new Date().toISOString().slice(0, 10));
    this.prisma.profileViewDaily
      .upsert({
        where: { artistId_day: { artistId, day } },
        update: { views: { increment: 1 } },
        create: { artistId, day, views: 1 },
      })
      .catch(() => undefined);
  }
}
