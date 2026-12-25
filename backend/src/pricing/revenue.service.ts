import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';

/** What Tulio earned, by source, for the admin panel. Provider fees are passed on, so they don't count. */
@Injectable()
export class RevenueService {
  constructor(private readonly prisma: PrismaService) {}

  async last30Days() {
    const createdAt = { gte: new Date(Date.now() - 30 * 86_400_000) };
    const [plans, promotions, orders, commissions, credits] = await Promise.all([
      this.prisma.planPayment.aggregate({ where: { createdAt }, _sum: { amountCents: true } }),
      this.prisma.promotion.aggregate({ where: { createdAt }, _sum: { totalCents: true, refundCents: true } }),
      this.prisma.order.aggregate({
        where: { createdAt, status: { notIn: ['CANCELLED', 'REFUNDED'] } },
        _sum: { platformFeeCents: true, buyerFeeCents: true, paymentFeeCents: true },
      }),
      this.prisma.commission.aggregate({
        where: { paidAt: createdAt, status: { not: 'CANCELLED' } },
        _sum: { platformFeeCents: true, buyerFeeCents: true, paymentFeeCents: true },
      }),
      this.prisma.creditEntry.aggregate({ where: { createdAt }, _sum: { amountCents: true } }),
    ]);
    const fees = (s: { platformFeeCents: number | null; buyerFeeCents: number | null; paymentFeeCents: number | null }) =>
      (s.platformFeeCents ?? 0) + (s.buyerFeeCents ?? 0) - (s.paymentFeeCents ?? 0);
    return {
      plansCents: plans._sum.amountCents ?? 0,
      promotionsCents: (promotions._sum.totalCents ?? 0) - (promotions._sum.refundCents ?? 0),
      protectCents: fees(orders._sum) + fees(commissions._sum),
      creditsCents: credits._sum.amountCents ?? 0,
    };
  }
}
