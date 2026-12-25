import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { Commission, Order, Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { PaymentsService } from '../payments/payments.service';
import { PayoutsService } from '../payouts/payouts.service';
import { RealtimeService } from '../realtime/realtime.service';
import { ConversationsService } from '../conversations/conversations.service';
import { MessageFilesService } from '../conversations/message-files.service';
import { CommissionsService, HELD_COMMISSION } from '../commissions/commissions.service';
import { PricingService } from '../pricing/pricing.service';
import { HELD, OrdersService } from '../shop/orders.service';
import { can, type AuthUser } from '../common/interfaces/auth-user.interface';
import { formatMoney } from '../common/utils/money';
import { paginate, skipTake } from '../common/utils/pagination';
import { plainText } from '../common/utils/sanitize';
import type { DecideDisputeDto, DisputesQueryDto, OpenDisputeDto } from './disputes.dto';

const DAY = 86_400_000;
const MAX_SUBMISSIONS = 10;
const person = { select: { id: true, username: true, displayName: true } } as const;
const include = {
  order: { include: { items: true, buyer: person, seller: person } },
  commission: { include: { buyer: person, artist: person } },
  openedBy: person,
  decidedBy: person,
  evidence: {
    orderBy: { createdAt: 'asc' as const },
    include: { author: person, files: { orderBy: { position: 'asc' as const }, omit: { path: true } } },
  },
} satisfies Prisma.DisputeInclude;

/** When the two sides disagree: either opens a case while the payment is held, both add evidence, staff decide. */
@Injectable()
export class DisputesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly payments: PaymentsService,
    private readonly payouts: PayoutsService,
    private readonly realtime: RealtimeService,
    private readonly conversations: ConversationsService,
    private readonly orders: OrdersService,
    private readonly commissions: CommissionsService,
    private readonly pricing: PricingService,
    private readonly files: MessageFilesService,
  ) {}

  async open(user: AuthUser, dto: OpenDisputeDto) {
    if (!!dto.orderId === !!dto.commissionId) throw new BadRequestException('Choose an order or a commission');
    const reason = plainText(dto.reason);
    const { evidenceDays, decisionDays } = await this.pricing.get();
    const evidenceDueAt = new Date(Date.now() + evidenceDays * DAY);

    const { dispute, parties, label } = await this.prisma.$transaction(async (tx) => {
      const held = dto.orderId ? await this.lockOrder(user, dto.orderId, tx) : await this.lockCommission(user, dto.commissionId!, tx);
      const scope = dto.orderId ? { orderId: dto.orderId } : { commissionId: dto.commissionId };
      if (await tx.dispute.count({ where: { status: 'OPEN', ...scope } })) throw new ConflictException('A case is already open for this');
      const dispute = await tx.dispute.create({
        data: { ...scope, openedById: user.id, kind: dto.kind, reason, evidenceDueAt, decisionDueAt: new Date(+evidenceDueAt + decisionDays * DAY) },
      });
      // Only orders from before Tulio Protect have a payout this early.
      await this.payouts.hold(scope, tx);
      if (dto.commissionId) {
        await this.conversations.systemMessage(dto.commissionId, `${user.displayName} opened a case with Tulio. The payment stays held until it is decided.`, tx);
      }
      return { dispute, ...held };
    });

    const other = parties.find((p) => p && p !== user.id);
    await this.realtime.notify(other, {
      text: `${user.displayName} opened a case about ${label}. Add your side within ${evidenceDays} days.`,
      link: `/disputes/${dispute.id}`,
    }, user.id);
    this.realtime.usersChanged(parties, dto.orderId ? 'orders' : 'commissions');
    this.realtime.staffChanged('disputes');
    this.realtime.staffNotice({ text: `New case: ${label}`, link: `/disputes/${dispute.id}`, topic: 'disputes' });
    return { id: dispute.id };
  }

  /** Checks the order can be disputed, and locks it so its payment can't be released in the same moment. */
  private async lockOrder(user: AuthUser, id: string, tx: Prisma.TransactionClient) {
    await tx.$queryRaw`SELECT id FROM orders WHERE id = ${id}::uuid FOR UPDATE`;
    const o = await tx.order.findUnique({ where: { id } });
    if (!o || (o.buyerId !== user.id && o.sellerId !== user.id)) throw new NotFoundException('Order not found');
    if (!HELD.includes(o.status)) throw new BadRequestException('A case can only be opened before the payment is released');
    return { parties: [o.buyerId, o.sellerId], label: `order #${o.number}` };
  }

  private async lockCommission(user: AuthUser, id: string, tx: Prisma.TransactionClient) {
    const c = await tx.commission.findUnique({ where: { id } });
    if (!c || (c.buyerId !== user.id && c.artistId !== user.id)) throw new NotFoundException('Commission not found');
    const res = await tx.commission.updateMany({ where: { id, status: { in: HELD_COMMISSION } }, data: { status: 'DISPUTED' } });
    if (res.count !== 1) throw new BadRequestException('A case can only be opened after paying and before the payment is released');
    return { parties: [c.buyerId, c.artistId], label: `commission #${c.number}` };
  }

  // ───────────── Evidence ─────────────

  /** Notes and files from one side: work in progress, proof of delivery, photos of a problem. */
  async addEvidence(user: AuthUser, id: string, body: string, files: Express.Multer.File[]) {
    const d = await this.prisma.dispute.findUnique({ where: { id }, include: { order: true, commission: true } });
    const parties = d ? partiesOf(d) : [];
    if (!d || !parties.includes(user.id)) throw new NotFoundException('Case not found');
    if (d.status !== 'OPEN') throw new ConflictException('This case is already decided');
    if (d.evidenceDueAt && d.evidenceDueAt < new Date()) throw new ConflictException('The time to add evidence is over. Our team is deciding now.');
    const text = plainText(body);
    if (!text && !files.length) throw new BadRequestException('Write a note or add a file');
    if ((await this.prisma.disputeEvidence.count({ where: { disputeId: id, authorId: user.id } })) >= MAX_SUBMISSIONS) {
      throw new BadRequestException(`You can add evidence up to ${MAX_SUBMISSIONS} times`);
    }
    const stored = await this.files.store(files, 'evidence');
    try {
      await this.prisma.disputeEvidence.create({
        data: { disputeId: id, authorId: user.id, body: text, files: { create: stored.map((f, position) => ({ ...f, position })) } },
      });
    } catch (err) {
      await this.files.discard(stored);
      throw err;
    }
    const other = parties.find((p) => p && p !== user.id);
    await this.realtime.notify(other, { text: `${user.displayName} added evidence to your case.`, link: `/disputes/${id}`, topic: 'disputes' }, user.id);
    this.realtime.staffChanged('disputes');
    return this.get(user, id);
  }

  async evidenceFile(user: AuthUser, id: string, fileId: string) {
    const d = await this.prisma.dispute.findUnique({ where: { id }, include: { order: true, commission: true } });
    if (!d || (!partiesOf(d).includes(user.id) && !can(user, 'disputes'))) throw new NotFoundException('File not found');
    const file = await this.prisma.evidenceFile.findFirst({ where: { id: fileId, evidence: { disputeId: id } } });
    if (!file) throw new NotFoundException('File not found');
    return this.files.read(file);
  }

  async get(user: AuthUser, id: string) {
    const d = await this.prisma.dispute.findUnique({ where: { id }, include });
    if (!d) throw new NotFoundException('Case not found');
    const parties = partiesOf(d);
    const staff = can(user, 'disputes');
    if (!parties.includes(user.id) && !staff) throw new NotFoundException('Case not found');
    const { order, commission, evidence, ...rest } = d;
    // The two parties see the summary, but not payment references or the other side's fees.
    const strip = <T extends { paymentRef: string | null; platformFeeCents: number | null; paymentFeeCents: number }>(x: T | null) =>
      x && (staff ? x : { ...x, paymentRef: undefined, platformFeeCents: undefined, paymentFeeCents: undefined });
    return {
      ...rest,
      order: strip(order),
      commission: strip(commission),
      /** What a full refund gives back to the buyer. */
      paidCents: paidOf(d),
      evidence: evidence.map((e) => ({ ...e, files: e.files.map((f) => ({ ...f, url: `/api/disputes/${id}/files/${f.id}` })) })),
      canAddEvidence: parties.includes(user.id) && d.status === 'OPEN' && (!d.evidenceDueAt || d.evidenceDueAt > new Date()),
      ...(staff ? { conversationId: await this.chatOf(d) } : {}),
    };
  }

  /** The chat in which the two sides agreed things, for staff to read. */
  private async chatOf(d: { commissionId: string | null; order: { buyerId: string | null; sellerId: string | null } | null }): Promise<string | null> {
    if (d.commissionId) {
      return (await this.prisma.conversation.findUnique({ where: { commissionId: d.commissionId }, select: { id: true } }))?.id ?? null;
    }
    const { buyerId, sellerId } = d.order ?? {};
    if (!buyerId || !sellerId) return null;
    const direct = await this.prisma.conversation.findFirst({
      where: { commissionId: null, AND: [{ participants: { some: { userId: buyerId } } }, { participants: { some: { userId: sellerId } } }] },
      select: { id: true },
    });
    return direct?.id ?? null;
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

    const paid = paidOf(d);
    let refund = 0;
    if (dto.outcome === 'REFUNDED') refund = paid;
    if (dto.outcome === 'PARTIAL_REFUND') {
      if (!dto.refundCents || dto.refundCents >= paid) {
        throw new BadRequestException(`The buyer's part must be between ৳0.01 and ${formatMoney(paid - 1)}`);
      }
      refund = dto.refundCents;
    }

    // Claimed first: two people deciding at once can't both move the money.
    const claimed = await this.prisma.dispute.updateMany({
      where: { id, status: 'OPEN' },
      data: { status: dto.outcome, refundCents: refund || null, decisionNote: plainText(dto.note), decidedById: actor.id, decidedAt: new Date() },
    });
    if (claimed.count !== 1) throw new ConflictException('This case was already decided');
    try {
      if (d.order) await this.settleOrder(d.order, id, dto.outcome, refund);
      else if (d.commission) await this.settleCommission(d.commission, id, dto.outcome, refund);
    } catch (err) {
      await this.prisma.dispute.update({
        where: { id },
        data: { status: 'OPEN', refundCents: null, decisionNote: null, decidedById: null, decidedAt: null },
      });
      throw err;
    }

    const parties = partiesOf(d);
    for (const p of parties) {
      await this.realtime.notify(p, { text: `Your case was decided: ${this.outcomeText(dto.outcome, refund)}`, link: `/disputes/${id}` }, actor.id);
    }
    this.realtime.usersChanged(parties, d.order ? 'orders' : 'commissions');
    return { id, status: dto.outcome, refundCents: refund || null, name: `Case ${id.slice(0, 8)}` };
  }

  private async settleOrder(order: Order, id: string, outcome: DecideDisputeDto['outcome'], refund: number) {
    if (outcome === 'REFUNDED') return void (await this.orders.refundOrder(order, refund, 'REFUNDED', `dispute ${id}`));
    await this.settleEarlierPayouts({ orderId: order.id }, refund);
    await this.orders.complete(order.id, refund, { decided: true });
    await this.payments.refund(order.paymentRef, refund, `dispute ${id}`);
  }

  private async settleCommission(c: Commission, id: string, outcome: DecideDisputeDto['outcome'], refund: number) {
    const message = `Tulio decided the case: ${this.outcomeText(outcome, refund)}.`;
    if (outcome === 'REFUNDED') {
      await this.prisma.$transaction(async (tx) => {
        await this.payouts.cancel({ commissionId: c.id }, tx);
        await tx.commission.update({
          where: { id: c.id },
          data: { status: 'CANCELLED', cancelledAt: new Date(), refundCents: refund, cancelReason: 'Refunded after a case was reviewed' },
        });
        await this.conversations.systemMessage(c.id, message, tx);
      });
    } else {
      await this.payouts.release({ commissionId: c.id });
      await this.commissions.complete(c.id, { from: 'DISPUTED', refundCents: refund, message });
    }
    await this.payments.refund(c.paymentRef, refund, `dispute ${id}`);
  }

  private outcomeText(outcome: string, refund: number) {
    return outcome === 'REFUNDED'
      ? `full refund (${formatMoney(refund)})`
      : outcome === 'PARTIAL_REFUND'
        ? `payment split, ${formatMoney(refund)} back to the buyer`
        : 'payment released to the seller';
  }

  /** Orders from before Tulio Protect may already have a payout waiting: the buyer's part comes out of it. */
  private async settleEarlierPayouts(scope: { orderId: string }, refund: number) {
    await this.prisma.$transaction(async (tx) => {
      let left = refund;
      const open = await tx.payout.findMany({ where: { ...scope, status: { in: ['PENDING', 'HELD'] } }, orderBy: { createdAt: 'desc' } });
      for (const p of open) {
        const cut = Math.min(left, p.amountCents);
        if (cut > 0) await tx.payout.update({ where: { id: p.id }, data: { amountCents: p.amountCents - cut } });
        left -= cut;
      }
      await this.payouts.release(scope, tx);
    });
  }
}

type Sides = {
  order: { buyerId: string | null; sellerId: string | null } | null;
  commission: { buyerId: string | null; artistId: string | null } | null;
};
const partiesOf = (d: Sides): (string | null)[] =>
  d.order ? [d.order.buyerId, d.order.sellerId] : [d.commission?.buyerId ?? null, d.commission?.artistId ?? null];

/** Everything the buyer paid, fees included. */
const paidOf = (d: { order: { totalCents: number } | null; commission: { paidCents: number; buyerFeeCents: number } | null }): number =>
  d.order ? d.order.totalCents : (d.commission?.paidCents ?? 0) + (d.commission?.buyerFeeCents ?? 0);
