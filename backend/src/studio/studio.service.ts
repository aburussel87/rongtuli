import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { PayoutsService } from '../payouts/payouts.service';
import { ACTIVE_COMMISSION } from '../profiles/profiles.service';
import type { AuthUser } from '../common/interfaces/auth-user.interface';

/** "Your studio": the seller dashboard's numbers, fetched in parallel. */
@Injectable()
export class StudioService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly payouts: PayoutsService,
  ) {}

  async summary(user: AuthUser) {
    const now = new Date();
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const since30 = new Date(Date.now() - 30 * 86_400_000);
    const person = { select: { username: true, displayName: true, avatarUrl: true } } as const;

    const [earned, toShip, requests, views, recentOrders, requestList, inProgress, me, artworks, pendingPayouts, heldCents] =
      await Promise.all([
        this.prisma.payout.aggregate({
          where: { sellerId: user.id, status: { not: 'CANCELLED' }, createdAt: { gte: monthStart } },
          _sum: { amountCents: true },
        }),
        this.prisma.order.count({ where: { sellerId: user.id, status: 'PAID' } }),
        this.prisma.commission.count({ where: { artistId: user.id, status: 'REQUESTED' } }),
        this.prisma.profileViewDaily.aggregate({ where: { artistId: user.id, day: { gte: since30 } }, _sum: { views: true } }),
        this.prisma.order.findMany({
          where: { sellerId: user.id },
          orderBy: { createdAt: 'desc' },
          take: 6,
          select: {
            id: true,
            code: true,
            number: true,
            status: true,
            totalCents: true,
            createdAt: true,
            buyer: person,
            items: { select: { artworkTitle: true, listingName: true, type: true, quantity: true } },
            transfer: { select: { status: true } },
          },
        }),
        this.prisma.commission.findMany({
          where: { artistId: user.id, status: { in: ['REQUESTED', 'QUOTED'] } },
          orderBy: { createdAt: 'desc' },
          take: 5,
          select: { id: true, title: true, status: true, startingPriceCents: true, budgetCents: true, intendedUse: true, createdAt: true, buyer: person },
        }),
        this.prisma.commission.count({ where: { artistId: user.id, status: ACTIVE_COMMISSION } }),
        this.prisma.user.findUniqueOrThrow({
          where: { id: user.id },
          select: { commissionsOpen: true, commissionSlots: true, adultConfirmedAt: true },
        }),
        this.prisma.artwork.groupBy({ by: ['status'], where: { artistId: user.id }, _count: true }),
        this.prisma.payout.aggregate({
          where: { sellerId: user.id, status: { in: ['PENDING', 'HELD'] } },
          _sum: { amountCents: true },
        }),
        this.payouts.heldFor(user.id),
      ]);

    return {
      earnedThisMonthCents: earned._sum.amountCents ?? 0,
      pendingPayoutCents: pendingPayouts._sum.amountCents ?? 0,
      heldCents,
      ordersToShip: toShip,
      newCommissionRequests: requests,
      profileViews30d: views._sum.views ?? 0,
      recentOrders,
      commissionRequests: requestList,
      commissions: {
        open: me.commissionsOpen,
        inProgress,
        slots: me.commissionSlots,
        slotsOpen: Math.max(0, me.commissionSlots - inProgress),
      },
      adultConfirmed: me.adultConfirmedAt !== null,
      artworks: Object.fromEntries(artworks.map((a) => [a.status, a._count])),
    };
  }
}
