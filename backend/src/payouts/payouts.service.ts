import { Injectable } from '@nestjs/common';
import type { Commission, Order, Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { SettingsService } from '../settings/settings.service';
import { paginate, skipTake } from '../common/utils/pagination';
import { RealtimeService } from '../realtime/realtime.service';

/**
 * Seller earnings ledger. A payout row is created when money becomes the seller's (delivery,
 * sketch delivered, balance paid), becomes available after the configured delay, and is held
 * while a dispute is open (Buying and selling: Payouts).
 */
@Injectable()
export class PayoutsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
    private readonly realtime: RealtimeService,
  ) {}

  async forDeliveredOrder(order: Order, tx: Prisma.TransactionClient = this.prisma) {
    if (!order.sellerId) return;
    const exists = await tx.payout.findFirst({ where: { orderId: order.id, status: { not: 'CANCELLED' } } });
    if (exists) return;
    const { payoutDelayDays } = await this.settings.get();
    // Discount codes are platform promotions: the seller is paid on the full price.
    const amount = order.subtotalCents - order.platformFeeCents + order.shippingCents;
    await tx.payout.create({
      data: {
        sellerId: order.sellerId,
        orderId: order.id,
        amountCents: amount,
        feeCents: order.platformFeeCents,
        description: `Order #${order.number}`,
        availableAt: new Date(Date.now() + payoutDelayDays * 86_400_000),
      },
    });
    this.realtime.usersChanged([order.sellerId], 'payouts');
  }

  async forCommission(
    commission: Pick<Commission, 'id' | 'number' | 'artistId'>,
    grossCents: number,
    feePercent: number,
    label: string,
    tx: Prisma.TransactionClient = this.prisma,
  ) {
    if (!commission.artistId) return;
    const fee = Math.round((grossCents * feePercent) / 100);
    await tx.payout.create({
      data: {
        sellerId: commission.artistId,
        commissionId: commission.id,
        amountCents: grossCents - fee,
        feeCents: fee,
        description: `Commission #${commission.number}: ${label}`,
        availableAt: new Date(),
      },
    });
    this.realtime.usersChanged([commission.artistId], 'payouts');
  }

  hold(where: { orderId?: string; commissionId?: string }, tx: Prisma.TransactionClient = this.prisma) {
    return tx.payout.updateMany({ where: { ...where, status: 'PENDING' }, data: { status: 'HELD' } });
  }

  release(where: { orderId?: string; commissionId?: string }, tx: Prisma.TransactionClient = this.prisma) {
    return tx.payout.updateMany({ where: { ...where, status: 'HELD' }, data: { status: 'PENDING' } });
  }

  cancel(where: { orderId?: string; commissionId?: string }, tx: Prisma.TransactionClient = this.prisma) {
    return tx.payout.updateMany({
      where: { ...where, status: { in: ['PENDING', 'HELD'] } },
      data: { status: 'CANCELLED' },
    });
  }

  /** Pays out everything due. Returns the number of payouts released. */
  async releaseDue(): Promise<number> {
    const due = await this.prisma.payout.findMany({
      where: { status: 'PENDING', availableAt: { lte: new Date() } },
      select: { id: true, sellerId: true },
    });
    if (due.length === 0) return 0;
    await this.prisma.payout.updateMany({
      where: { id: { in: due.map((d) => d.id) }, status: 'PENDING' },
      data: { status: 'PAID', paidAt: new Date() },
    });
    // Orders whose payout went out are complete.
    await this.prisma.order.updateMany({
      where: { status: 'DELIVERED', payouts: { some: { status: 'PAID' } } },
      data: { status: 'COMPLETED' },
    });
    this.realtime.usersChanged(due.map((d) => d.sellerId), 'payouts');
    this.realtime.staffChanged('payouts');
    return due.length;
  }

  async mine(sellerId: string, page: number, limit: number) {
    const where = { sellerId };
    const [rows, total, sums] = await Promise.all([
      this.prisma.payout.findMany({ where, orderBy: { createdAt: 'desc' }, ...skipTake(page, limit) }),
      this.prisma.payout.count({ where }),
      this.prisma.payout.groupBy({ by: ['status'], where, _sum: { amountCents: true } }),
    ]);
    const totals = Object.fromEntries(sums.map((s) => [s.status, s._sum.amountCents ?? 0]));
    return { ...paginate(rows, total, page, limit), totals };
  }

  async adminList(status: string | undefined, page: number, limit: number) {
    const where = status ? { status: status as 'PENDING' | 'HELD' | 'PAID' | 'CANCELLED' } : {};
    const [rows, total] = await Promise.all([
      this.prisma.payout.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        ...skipTake(page, limit),
        include: { seller: { select: { username: true, displayName: true } } },
      }),
      this.prisma.payout.count({ where }),
    ]);
    return paginate(rows, total, page, limit);
  }
}
