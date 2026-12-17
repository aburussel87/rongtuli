import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { PaymentsService } from '../payments/payments.service';
import { PayoutsService } from '../payouts/payouts.service';
import { RealtimeService } from '../realtime/realtime.service';
import { ConversationsService } from '../conversations/conversations.service';
import { OrdersService } from '../shop/orders.service';
import { can, type AuthUser } from '../common/interfaces/auth-user.interface';
import { formatUsd } from '../common/utils/money';
import { paginate, skipTake } from '../common/utils/pagination';
import { plainText } from '../common/utils/sanitize';
import type { DecideDisputeDto, DisputesQueryDto, OpenDisputeDto } from './disputes.dto';

const WINDOW_DAYS = 30;
const person = { select: { id: true, username: true, displayName: true } } as const;
const include = {
  order: { include: { items: true, buyer: person, seller: person } },
  commission: { include: { buyer: person, artist: person } },
  openedBy: person,
  decidedBy: person,
} satisfies Prisma.DisputeInclude;

/** "If you cannot agree": either side opens a case, payouts are held, staff decide. */
@Injectable()
export class DisputesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly payments: PaymentsService,
    private readonly payouts: PayoutsService,
    private readonly realtime: RealtimeService,
    private readonly conversations: ConversationsService,
    private readonly orders: OrdersService,
  ) {}

  async open(user: AuthUser, dto: OpenDisputeDto) {
    if (!!dto.orderId === !!dto.commissionId) throw new BadRequestException('Choose an order or a commission');
    const reason = plainText(dto.reason);
    const windowStart = Date.now() - WINDOW_DAYS * 86_400_000;
    let parties: (string | null)[];
    let label: string;

    if (dto.orderId) {
      const order = await this.prisma.order.findUnique({ where: { id: dto.orderId } });
      if (!order || (order.buyerId !== user.id && order.sellerId !== user.id)) throw new NotFoundException('Order not found');
      if (!order.deliveredAt && order.status !== 'SHIPPED') throw new BadRequestException('You can open a case once the order has shipped');
      if (order.deliveredAt && order.deliveredAt.getTime() < windowStart) {
        throw new BadRequestException(`Cases must be opened within ${WINDOW_DAYS} days of delivery`);
      }
      if (['REFUNDED', 'CANCELLED'].includes(order.status)) throw new BadRequestException('This order was already refunded');
      parties = [order.buyerId, order.sellerId];
      label = `order #${order.number}`;
    } else {
      const c = await this.prisma.commission.findUnique({ where: { id: dto.commissionId } });
      if (!c || (c.buyerId !== user.id && c.artistId !== user.id)) throw new NotFoundException('Commission not found');
      if (!['FINAL_PREVIEW', 'COMPLETED'].includes(c.status) || !c.previewDeliveredAt) {
        throw new BadRequestException('A case can be opened once the finished piece is delivered');
      }
      if (c.previewDeliveredAt.getTime() < windowStart) {
        throw new BadRequestException(`Cases must be opened within ${WINDOW_DAYS} days of delivery`);
      }
      parties = [c.buyerId, c.artistId];
      label = `commission #${c.number}`;
    }

    const existing = await this.prisma.dispute.findFirst({
      where: { status: 'OPEN', ...(dto.orderId ? { orderId: dto.orderId } : { commissionId: dto.commissionId }) },
    });
    if (existing) throw new ConflictException('A case is already open for this');

    const dispute = await this.prisma.$transaction(async (tx) => {
      const d = await tx.dispute.create({
        data: { orderId: dto.orderId, commissionId: dto.commissionId, openedById: user.id, reason },
      });
      await this.payouts.hold(dto.orderId ? { orderId: dto.orderId } : { commissionId: dto.commissionId }, tx);
      if (dto.commissionId) {
        await tx.commission.update({ where: { id: dto.commissionId }, data: { status: 'DISPUTED' } });
        await this.conversations.systemMessage(dto.commissionId, `${user.displayName} opened a case with Rongtuli support.`, tx);
      }
      return d;
    });

    const other = parties.find((p) => p && p !== user.id);
    await this.realtime.notify(other, {
      text: `${user.displayName} opened a case about ${label}. Add your photos and messages.`,
      link: `/disputes/${dispute.id}`,
    }, user.id);
    this.realtime.staffChanged('disputes');
    this.realtime.staffNotice({ text: `New case: ${label}`, link: `/disputes/${dispute.id}`, topic: 'disputes' });
    return { id: dispute.id };
  }

  async get(user: AuthUser, id: string) {
    const d = await this.prisma.dispute.findUnique({ where: { id }, include });
    if (!d) throw new NotFoundException('Case not found');
    const parties = [d.order?.buyerId, d.order?.sellerId, d.commission?.buyerId, d.commission?.artistId];
    if (!parties.includes(user.id) && !can(user, 'disputes')) throw new NotFoundException('Case not found');
    const { order, ...rest } = d;
    // Parties see the order summary but not the internal payment reference.
    return { ...rest, order: order && { ...order, paymentRef: can(user, 'disputes') ? order.paymentRef : undefined } };
  }

  async mine(user: AuthUser) {
    return this.prisma.dispute.findMany({
      where: {
        OR: [
          { order: { OR: [{ buyerId: user.id }, { sellerId: user.id }] } },
          { commission: { OR: [{ buyerId: user.id }, { artistId: user.id }] } },
        ],
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: { order: { select: { number: true } }, commission: { select: { number: true, title: true } } },
    });
  }

  async list(q: DisputesQueryDto) {
    const where = q.status ? { status: q.status } : {};
    const [rows, total] = await Promise.all([
      this.prisma.dispute.findMany({ where, orderBy: { createdAt: 'desc' }, include, ...skipTake(q.page, q.limit) }),
      this.prisma.dispute.count({ where }),
    ]);
    return paginate(rows, total, q.page, q.limit);
  }

  async decide(actor: AuthUser, id: string, dto: DecideDisputeDto) {
    const d = await this.prisma.dispute.findUnique({ where: { id }, include: { order: true, commission: true } });
    if (!d) throw new NotFoundException('Case not found');
    if (d.status !== 'OPEN') throw new ConflictException('This case was already decided');

    const paid = d.order
      ? d.order.totalCents
      : (d.commission?.depositPaidAt ? (d.commission.depositCents ?? 0) : 0) +
        (d.commission?.balancePaidAt ? (d.commission.balanceCents ?? 0) : 0);
    let refund = 0;
    if (dto.outcome === 'REFUNDED') refund = paid;
    if (dto.outcome === 'PARTIAL_REFUND') {
      if (!dto.refundCents || dto.refundCents >= paid) {
        throw new BadRequestException(`A partial refund must be between $0.01 and ${formatUsd(paid - 1)}`);
      }
      refund = dto.refundCents;
    }
    const scope = d.orderId ? { orderId: d.orderId } : { commissionId: d.commissionId! };

    if (d.order) {
      if (dto.outcome === 'REFUNDED') {
        await this.orders.refundOrder(d.order, refund, 'REFUNDED', `dispute ${id}`);
      } else {
        await this.payments.refund(d.order.paymentRef, refund, `dispute ${id}`);
        await this.prisma.$transaction(async (tx) => {
          if (refund > 0) await tx.order.update({ where: { id: d.order!.id }, data: { refundCents: refund } });
          await this.reducePayouts(scope, refund, tx);
          await this.payouts.release(scope, tx);
        });
      }
    } else if (d.commission) {
      const c = d.commission;
      await this.payments.refund(null, refund, `dispute ${id}`);
      await this.prisma.$transaction(async (tx) => {
        if (dto.outcome === 'REFUNDED') {
          await this.payouts.cancel(scope, tx);
          await tx.commission.update({
            where: { id: c.id },
            data: { status: 'CANCELLED', cancelledAt: new Date(), refundCents: refund, cancelReason: 'Refunded after a dispute review' },
          });
        } else {
          await this.reducePayouts(scope, refund, tx);
          await this.payouts.release(scope, tx);
          await tx.commission.update({
            where: { id: c.id },
            data: { status: c.balancePaidAt ? 'COMPLETED' : 'FINAL_PREVIEW', ...(refund ? { refundCents: refund } : {}) },
          });
        }
        await this.conversations.systemMessage(c.id, `Rongtuli support decided the case: ${this.outcomeText(dto.outcome, refund)}.`, tx);
      });
    }

    const updated = await this.prisma.dispute.update({
      where: { id },
      data: {
        status: dto.outcome,
        refundCents: refund || null,
        decisionNote: plainText(dto.note),
        decidedById: actor.id,
        decidedAt: new Date(),
      },
    });

    const parties = d.order ? [d.order.buyerId, d.order.sellerId] : [d.commission?.buyerId, d.commission?.artistId];
    for (const p of parties) {
      await this.realtime.notify(p, { text: `Your case was decided: ${this.outcomeText(dto.outcome, refund)}`, link: `/disputes/${id}` }, actor.id);
    }
    return { ...updated, name: `Case ${id.slice(0, 8)}` };
  }

  private outcomeText(outcome: string, refund: number) {
    return outcome === 'REFUNDED'
      ? `full refund (${formatUsd(refund)})`
      : outcome === 'PARTIAL_REFUND'
        ? `partial refund of ${formatUsd(refund)}`
        : 'payment released to the seller';
  }

  /** Takes a partial refund out of the seller's not-yet-paid payouts. */
  private async reducePayouts(scope: { orderId?: string; commissionId?: string }, refund: number, tx: Prisma.TransactionClient) {
    let left = refund;
    const open = await tx.payout.findMany({ where: { ...scope, status: { in: ['PENDING', 'HELD'] } }, orderBy: { createdAt: 'desc' } });
    for (const p of open) {
      if (left <= 0) break;
      const cut = Math.min(left, p.amountCents);
      await tx.payout.update({ where: { id: p.id }, data: { amountCents: p.amountCents - cut } });
      left -= cut;
    }
  }
}
