import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { ArtworkPicturesService } from '../artworks/artwork-pictures.service';
import { PrismaService } from '../database/prisma.service';
import { PayoutsService } from '../payouts/payouts.service';
import { PlansService } from '../plans/plans.service';
import { RevenueService } from '../pricing/revenue.service';
import { RealtimeService } from '../realtime/realtime.service';
import { ModerationService } from '../reports/moderation.service';
import type { AuthUser } from '../common/interfaces/auth-user.interface';
import { paginate, skipTake } from '../common/utils/pagination';
import type {
  AdminArtworksQueryDto,
  AdminUsersQueryDto,
  DiscountCodeDto,
  ModerateUserDto,
  UpdateDiscountCodeDto,
} from './admin.dto';

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly moderation: ModerationService,
    private readonly realtime: RealtimeService,
    private readonly pictures: ArtworkPicturesService,
    private readonly revenue: RevenueService,
    private readonly payouts: PayoutsService,
    private readonly plans: PlansService,
  ) {}

  /** Staff home page: everything that needs attention, in one round of parallel queries. */
  async dashboard() {
    const since30 = new Date(Date.now() - 30 * 86_400_000);
    const sold = { status: { in: ['PAID', 'SHIPPED', 'DELIVERED', 'COMPLETED'] as ('PAID' | 'SHIPPED' | 'DELIVERED' | 'COMPLETED')[] } };
    const [
      users,
      newUsers,
      artists,
      published,
      orders30,
      gmv30,
      revenue30,
      openReports,
      openDisputes,
      activeCommissions,
      pendingPayouts,
      heldCents,
      openJobs,
      adsToReview,
      artToCheck,
      recentReports,
      recentOrders,
    ] = await Promise.all([
      this.prisma.user.count({ where: { role: 'USER', isActive: true } }),
      this.prisma.user.count({ where: { role: 'USER', createdAt: { gte: since30 } } }),
      this.prisma.user.count({ where: { artworks: { some: { status: 'PUBLISHED' } } } }),
      this.prisma.artwork.count({ where: { status: 'PUBLISHED' } }),
      this.prisma.order.count({ where: { ...sold, createdAt: { gte: since30 } } }),
      this.prisma.order.aggregate({ where: { ...sold, createdAt: { gte: since30 } }, _sum: { totalCents: true } }),
      this.revenue.last30Days(),
      this.prisma.report.count({ where: { status: 'OPEN' } }),
      this.prisma.dispute.count({ where: { status: 'OPEN' } }),
      this.prisma.commission.count({ where: { status: { in: ['IN_PROGRESS', 'SKETCH_REVIEW', 'COLOUR_PASS', 'FINAL_PREVIEW'] } } }),
      this.prisma.payout.aggregate({ where: { status: { in: ['PENDING', 'HELD'] } }, _sum: { amountCents: true }, _count: true }),
      this.payouts.heldFor(),
      this.prisma.jobPost.count({ where: { status: 'OPEN' } }),
      this.prisma.promotion.count({ where: { status: 'REVIEW' } }),
      this.prisma.artwork.count({ where: { status: 'PENDING', waitingFor: 'STAFF' } }),
      this.prisma.report.findMany({
        where: { status: 'OPEN' },
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: { id: true, targetLabel: true, reason: true, createdAt: true },
      }),
      this.prisma.order.findMany({
        orderBy: { createdAt: 'desc' },
        take: 6,
        select: {
          id: true,
          code: true,
          number: true,
          status: true,
          totalCents: true,
          createdAt: true,
          buyer: { select: { username: true } },
          seller: { select: { username: true } },
          items: { take: 1, select: { artworkTitle: true, listingName: true } },
          transfer: { select: { status: true } },
        },
      }),
    ]);
    return {
      users,
      newUsers30d: newUsers,
      artists,
      publishedArtworks: published,
      orders30d: orders30,
      gmv30dCents: gmv30._sum.totalCents ?? 0,
      revenue30d: revenue30,
      heldCents,
      openJobs,
      adsToReview,
      artToCheck,
      openReports,
      openDisputes,
      activeCommissions,
      pendingPayouts: { count: pendingPayouts._count, amountCents: pendingPayouts._sum.amountCents ?? 0 },
      recentReports,
      recentOrders,
    };
  }

  // ───────────── Members ─────────────

  async users(q: AdminUsersQueryDto) {
    const now = new Date();
    const where: Prisma.UserWhereInput = {
      // Staff accounts live on the Staff page, not in the members list.
      role: 'USER',
      ...(q.state === 'closed' ? { isActive: false } : {}),
      ...(q.state === 'suspended' ? { isActive: true, suspendedUntil: { gt: now } } : {}),
      ...(q.state === 'active'
        ? { isActive: true, OR: [{ suspendedUntil: null }, { suspendedUntil: { lte: now } }] }
        : {}),
      ...(q.q
        ? {
            AND: [
              {
                OR: [
                  { username: { contains: q.q.replace(/^@/, ''), mode: 'insensitive' } },
                  { displayName: { contains: q.q, mode: 'insensitive' } },
                  { email: { contains: q.q, mode: 'insensitive' } },
                ],
              },
            ],
          }
        : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        ...skipTake(q.page, q.limit),
        select: {
          id: true,
          username: true,
          displayName: true,
          email: true,
          role: true,
          isActive: true,
          suspendedUntil: true,
          avatarUrl: true,
          createdAt: true,
          lastLoginAt: true,
          _count: { select: { artworks: true, sales: true, purchases: true, moderationActions: true } },
        },
      }),
      this.prisma.user.count({ where }),
    ]);
    return paginate(rows, total, q.page, q.limit);
  }

  async user(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        username: true,
        displayName: true,
        email: true,
        role: true,
        isActive: true,
        suspendedUntil: true,
        bio: true,
        location: true,
        avatarUrl: true,
        adultConfirmedAt: true,
        commissionsOpen: true,
        createdAt: true,
        lastLoginAt: true,
        _count: { select: { artworks: true, sales: true, purchases: true, commissionsAsArtist: true, commissionsAsBuyer: true, followers: true } },
      },
    });
    if (!user) throw new NotFoundException('User not found');
    const [history, reportsAgainst, recentArtworks, plan] = await Promise.all([
      this.moderation.history(id),
      this.prisma.report.count({ where: { targetType: 'USER', targetId: id } }),
      this.prisma.artwork.findMany({
        where: { artistId: id },
        orderBy: { createdAt: 'desc' },
        take: 8,
        select: { id: true, slug: true, title: true, status: true, images: { take: 1, orderBy: { position: 'asc' }, select: { url: true } } },
      }),
      user.role === 'USER' ? this.plans.adminState(id) : null,
    ]);
    return { ...user, history, reportsAgainst, recentArtworks, plan };
  }

  moderate(actor: AuthUser, id: string, dto: ModerateUserDto) {
    return this.moderation.act(actor, id, dto.type, dto.reason, dto.days);
  }

  // ───────────── Artworks ─────────────

  async artworks(q: AdminArtworksQueryDto) {
    const where: Prisma.ArtworkWhereInput = {
      ...(q.status ? { status: q.status } : {}),
      // The AI's checks come here only when it passes them on.
      ...(q.status === 'PENDING' ? { waitingFor: 'STAFF' } : {}),
      ...(q.q
        ? {
            OR: [
              { title: { contains: q.q, mode: 'insensitive' } },
              { artist: { username: { contains: q.q.replace(/^@/, ''), mode: 'insensitive' } } },
            ],
          }
        : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.artwork.findMany({
        where,
        // Whoever has waited longest is checked first.
        orderBy: q.status === 'PENDING' ? { submittedAt: 'asc' } : { createdAt: 'desc' },
        ...skipTake(q.page, q.limit),
        select: {
          id: true,
          slug: true,
          description: true,
          medium: true,
          category: true,
          submittedAt: true,
          waitingFor: true,
          aiPercent: true,
          reviewNote: true,
          aiGenerated: true,
          title: true,
          status: true,
          madeHow: true,
          isMature: true,
          priceFromCents: true,
          createdAt: true,
          publishedAt: true,
          artist: { select: { id: true, username: true, displayName: true } },
          images: { orderBy: { position: 'asc' }, select: { id: true, url: true, width: true, height: true } },
          _count: { select: { likes: true, comments: true } },
        },
      }),
      this.prisma.artwork.count({ where }),
    ]);
    return paginate(rows, total, q.page, q.limit);
  }

  async setArtworkStatus(actor: AuthUser, id: string, status: 'REMOVED' | 'PUBLISHED', note: string) {
    const artwork = await this.prisma.artwork.findUnique({ where: { id } });
    if (!artwork) throw new NotFoundException('Artwork not found');
    if (status === 'PUBLISHED' && artwork.status !== 'REMOVED') throw new ConflictException('Only removed work can be restored');
    await this.prisma.artwork.update({
      where: { id },
      data: { status, ...(status === 'PUBLISHED' ? { publishedAt: artwork.publishedAt ?? new Date(), approvedAt: new Date(), reviewNote: null } : {}) },
    });
    // Closes the links of removed work. A storage hiccup is logged there and must not stop the moderation.
    await this.pictures.refresh(id).catch(() => {});
    await this.prisma.moderationAction.create({
      data: {
        userId: artwork.artistId,
        actorId: actor.id,
        type: status === 'REMOVED' ? 'CONTENT_REMOVAL' : 'RESTORE',
        reason: `“${artwork.title}”: ${note}`,
      },
    });
    await this.realtime.notify(artwork.artistId, {
      text:
        status === 'REMOVED'
          ? `“${artwork.title}” was removed by moderators: ${note}. You can appeal within 14 days.`
          : `“${artwork.title}” was restored.`,
      link: '/studio/artworks',
      push: 'always',
    }, actor.id);
    return { id, title: artwork.title, status };
  }

  async hideComment(id: string) {
    const comment = await this.prisma.comment.findUnique({ where: { id }, select: { id: true, body: true, artworkId: true } });
    if (!comment) throw new NotFoundException('Comment not found');
    await this.prisma.comment.update({ where: { id }, data: { isHidden: true } });
    this.realtime.commentRemoved(comment.artworkId, id);
    return { id, name: comment.body.slice(0, 60) };
  }

  // ───────────── Discount codes ─────────────

  discountCodes() {
    return this.prisma.discountCode.findMany({
      orderBy: { createdAt: 'desc' },
      include: { _count: { select: { orders: true } } },
    });
  }

  createDiscount(dto: DiscountCodeDto) {
    return this.prisma.discountCode.create({
      data: { ...dto, expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : null },
    });
  }

  updateDiscount(id: string, dto: UpdateDiscountCodeDto) {
    return this.prisma.discountCode.update({
      where: { id },
      data: { ...dto, expiresAt: dto.expiresAt === undefined ? undefined : dto.expiresAt ? new Date(dto.expiresAt) : null },
    });
  }

  /** Codes already used on orders are deactivated rather than deleted, to keep order history whole. */
  async deleteDiscount(id: string) {
    const code = await this.prisma.discountCode.findUnique({ where: { id }, include: { _count: { select: { orders: true } } } });
    if (!code) throw new NotFoundException('Code not found');
    if (code._count.orders > 0) {
      throw new ConflictException(`This code was used on ${code._count.orders} order(s). Deactivate it instead.`);
    }
    await this.prisma.discountCode.delete({ where: { id } });
    return { id, code: code.code, deleted: true };
  }
}
