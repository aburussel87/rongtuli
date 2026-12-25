import { Injectable } from '@nestjs/common';
import type { Commission, CommissionStatus, Order, Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { paginate, skipTake } from '../common/utils/pagination';
import { RealtimeService } from '../realtime/realtime.service';

const HELD_COMMISSIONS = { in: ['IN_PROGRESS', 'SKETCH_REVIEW', 'COLOUR_PASS', 'FINAL_PREVIEW', 'DISPUTED'] as CommissionStatus[] };

/**
 * Seller earnings ledger (Tulio Protect). Until both sides have confirmed, the money is held and
 * there is no row here. Confirming creates one, and the timed jobs send it.
 */
@Injectable()
export class PayoutsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeService,
  ) {}

  /** The seller's payment for an order both sides confirmed, minus fees and anything refunded to the buyer. */
  async forOrder(order: Order, refundCents = 0, tx: Prisma.TransactionClient = this.prisma) {
    if (!order.sellerId) return;
    const exists = await tx.payout.findFirst({ where: { orderId: order.id, status: { not: 'CANCELLED' } } });
    if (exists) return;
    // Discount codes are platform promotions: the seller is paid on the full price.
    const net = order.subtotalCents - order.platformFeeCents + order.shippingCents;
    await this.add(tx, order.sellerId, { orderId: order.id }, Math.max(0, net - refundCents), order.platformFeeCents, `Order #${order.number}`);
  }

  /** The artist's payment for a commission both sides confirmed. Older commissions already paid out a share at the sketch. */
  async forCommission(c: Commission, refundCents = 0, tx: Prisma.TransactionClient = this.prisma) {
    if (!c.artistId) return;
    const earlier = await tx.payout.aggregate({
      where: { commissionId: c.id, status: { not: 'CANCELLED' } },
      _sum: { amountCents: true, feeCents: true },
    });
    const alreadyOut = (earlier._sum.amountCents ?? 0) + (earlier._sum.feeCents ?? 0);
    const fee = c.platformFeeCents ?? 0;
    const net = c.paidCents - alreadyOut - fee;
    await this.add(tx, c.artistId, { commissionId: c.id }, Math.max(0, net - refundCents), fee, `Commission #${c.number}`);
  }

  private async add(
    tx: Prisma.TransactionClient,
    sellerId: string,
    source: { orderId: string } | { commissionId: string },
    amountCents: number,
    feeCents: number,
    description: string,
  ) {
    if (amountCents <= 0 && feeCents <= 0) return;
    await tx.payout.create({ data: { sellerId, ...source, amountCents, feeCents, description, availableAt: new Date() } });
    this.realtime.usersChanged([sellerId], 'payouts');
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

  /** What the seller will get once the open orders are confirmed: paid by the buyer, held by Tulio. */
  async heldFor(sellerId?: string): Promise<number> {
    const [orders, commissions, early] = await Promise.all([
      this.prisma.order.aggregate({
        where: { sellerId, status: { in: ['PAID', 'SHIPPED', 'DELIVERED'] }, payouts: { none: { status: { not: 'CANCELLED' } } } },
        _sum: { subtotalCents: true, shippingCents: true, platformFeeCents: true },
      }),
      this.prisma.commission.aggregate({ where: { artistId: sellerId, status: HELD_COMMISSIONS }, _sum: { paidCents: true, platformFeeCents: true } }),
      this.prisma.payout.aggregate({
        where: { sellerId, status: { not: 'CANCELLED' }, commission: { status: HELD_COMMISSIONS } },
        _sum: { amountCents: true, feeCents: true },
      }),
    ]);
    const n = (x: number | null) => x ?? 0;
    return (
      n(orders._sum.subtotalCents) + n(orders._sum.shippingCents) - n(orders._sum.platformFeeCents) +
      n(commissions._sum.paidCents) - n(commissions._sum.platformFeeCents) - n(early._sum.amountCents) - n(early._sum.feeCents)
    );
  }

  async mine(sellerId: string, page: number, limit: number) {
    const where = { sellerId };
    const [rows, total, heldCents, sums] = await Promise.all([
      this.prisma.payout.findMany({ where, orderBy: { createdAt: 'desc' }, ...skipTake(page, limit) }),
      this.prisma.payout.count({ where }),
      this.heldFor(sellerId),
      this.prisma.payout.groupBy({ by: ['status'], where, _sum: { amountCents: true } }),
    ]);
    const totals = Object.fromEntries(sums.map((s) => [s.status, s._sum.amountCents ?? 0]));
    return { ...paginate(rows, total, page, limit), totals, heldCents };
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
