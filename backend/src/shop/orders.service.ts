import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { Order, OrderStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { PaymentsService } from '../payments/payments.service';
import { PayoutsService } from '../payouts/payouts.service';
import { RealtimeService } from '../realtime/realtime.service';
import { PricingService } from '../pricing/pricing.service';
import { ArtworksService } from '../artworks/artworks.service';
import { transferLink, transferLinkSelect } from '../ownership/sale';
import { TransfersService } from '../ownership/transfers.service';
import { can, type AuthUser } from '../common/interfaces/auth-user.interface';
import { paginate, skipTake } from '../common/utils/pagination';
import { plainText } from '../common/utils/sanitize';
import type { OrdersQueryDto, ReviewDto, ShipOrderDto } from './dto/shop.dto';

const party = { select: { id: true, username: true, displayName: true, avatarUrl: true } } as const;

export const orderInclude = {
  items: { include: { listing: { select: { artwork: { select: { slug: true } } } } } },
  buyer: party,
  seller: party,
  reviews: { select: { id: true, rating: true, body: true, createdAt: true } },
  disputes: { orderBy: { createdAt: 'desc' as const }, select: { id: true, status: true, createdAt: true } },
  payouts: { select: { id: true, amountCents: true, status: true, availableAt: true } },
  transfer: { select: transferLinkSelect },
} satisfies Prisma.OrderInclude;

const DAY = 86_400_000;
/** Paid, and the money is still with Tulio. */
export const HELD: OrderStatus[] = ['PAID', 'SHIPPED', 'DELIVERED'];

type OrderRow = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly payments: PaymentsService,
    private readonly payouts: PayoutsService,
    private readonly realtime: RealtimeService,
    private readonly artworks: ArtworksService,
    private readonly pricing: PricingService,
    private readonly transfers: TransfersService,
  ) {}

  /** Shapes an order for the viewer. Buyers never see the seller's fee; sellers see their payout. */
  private toDto(o: OrderRow, autoConfirmDays: number, viewer?: AuthUser) {
    const held = HELD.includes(o.status) && !o.disputes.some((d) => d.status === 'OPEN');
    const asSeller = viewer?.id === o.sellerId || can(viewer, 'orders');
    const { paymentRef, platformFeeCents, paymentFeeCents: _providerShare, payouts, transfer: t, ...rest } = o;
    return {
      ...rest,
      items: o.items.map(({ listing, ...i }) => ({ ...i, artworkSlug: listing?.artwork.slug ?? null })),
      ...(asSeller
        ? { platformFeeCents, payoutCents: o.subtotalCents - platformFeeCents + o.shippingCents, payouts }
        : {}),
      ...(can(viewer, 'orders') ? { paymentRef } : {}),
      /** A digital original that changes owner instead of being sent. */
      transfer: t && transferLink(t),
      canReview: viewer?.id === o.buyerId && ['DELIVERED', 'COMPLETED'].includes(o.status) && o.reviews.length === 0,
      canShip: viewer?.id === o.sellerId && o.status === 'PAID' && !t,
      canCancel: viewer?.id === o.sellerId && o.status === 'PAID' && held,
      canMarkDelivered: viewer?.id === o.sellerId && held && o.status !== 'DELIVERED' && !t,
      canConfirm: viewer?.id === o.buyerId && held && (t ? t.status === 'ACCEPTED' : o.status !== 'PAID'),
      canDispute: (viewer?.id === o.buyerId || viewer?.id === o.sellerId) && held,
      // Silence counts as confirmed after this.
      autoConfirmAt: held && o.deliveredAt ? new Date(o.deliveredAt.getTime() + autoConfirmDays * DAY) : null,
    };
  }

  private async toDtos(rows: OrderRow[], viewer: AuthUser) {
    const { autoConfirmDays } = await this.pricing.get();
    return rows.map((o) => this.toDto(o, autoConfirmDays, viewer));
  }

  private filters(q: OrdersQueryDto): Prisma.OrderWhereInput {
    const code = q.q?.replace(/^#/, '').toUpperCase() ?? '';
    // The short numbers from before, which are still in older notices and emails.
    const n = /^\d{1,9}$/.test(code) ? Number(code) : null;
    return {
      ...(q.status ? { status: q.status } : {}),
      ...(q.q
        ? {
            OR: [
              ...(n === null ? [] : [{ number: n }]),
              ...(/^T?\d{4,}$/.test(code) ? [{ code: { contains: code } }] : []),
              { items: { some: { artworkTitle: { contains: q.q, mode: 'insensitive' as const } } } },
              { contactEmail: { contains: q.q, mode: 'insensitive' as const } },
            ],
          }
        : {}),
    };
  }

  async purchases(user: AuthUser, q: OrdersQueryDto) {
    const where = { buyerId: user.id, ...this.filters(q) };
    const [rows, total] = await Promise.all([
      this.prisma.order.findMany({ where, orderBy: { createdAt: 'desc' }, include: orderInclude, ...skipTake(q.page, q.limit) }),
      this.prisma.order.count({ where }),
    ]);
    return paginate(await this.toDtos(rows, user), total, q.page, q.limit);
  }

  async sales(user: AuthUser, q: OrdersQueryDto) {
    const where = { sellerId: user.id, ...this.filters(q) };
    const [rows, total] = await Promise.all([
      this.prisma.order.findMany({ where, orderBy: { createdAt: 'desc' }, include: orderInclude, ...skipTake(q.page, q.limit) }),
      this.prisma.order.count({ where }),
    ]);
    return paginate(await this.toDtos(rows, user), total, q.page, q.limit);
  }

  async adminList(q: OrdersQueryDto, viewer: AuthUser) {
    const where = this.filters(q);
    const [rows, total] = await Promise.all([
      this.prisma.order.findMany({ where, orderBy: { createdAt: 'desc' }, include: orderInclude, ...skipTake(q.page, q.limit) }),
      this.prisma.order.count({ where }),
    ]);
    return paginate(await this.toDtos(rows, viewer), total, q.page, q.limit);
  }

  async get(user: AuthUser, id: string) {
    const order = await this.prisma.order.findUnique({ where: { id }, include: orderInclude });
    if (!order || (order.buyerId !== user.id && order.sellerId !== user.id && !can(user, 'orders'))) {
      throw new NotFoundException('Order not found');
    }
    return this.toDto(order, (await this.pricing.get()).autoConfirmDays, user);
  }

  async ship(user: AuthUser, id: string, dto: ShipOrderDto) {
    const order = await this.sellerOrder(user, id);
    if (order.status !== 'PAID') throw new ConflictException('Only paid orders can be marked as shipped');
    await this.assertSent(id);
    await this.prisma.order.update({
      where: { id },
      data: { status: 'SHIPPED', shippedAt: new Date(), carrier: dto.carrier, trackingNumber: dto.trackingNumber },
    });
    await this.realtime.notify(order.buyerId, {
      text: `Order ${order.code} has shipped (${dto.carrier} ${dto.trackingNumber})`,
      link: `/orders/${order.id}`,
      topic: 'orders',
    }, user.id);
    this.realtime.usersChanged([order.buyerId, order.sellerId], 'orders');
    return this.get(user, id);
  }

  /**
   * The seller's half of the confirmation: the order arrived (or was handed over). Staff can do it
   * too, and so does the timed job for orders shipped long ago. The buyer still has to confirm.
   */
  async markDelivered(user: AuthUser | null, id: string) {
    const order = await this.prisma.order.findUnique({ where: { id } });
    if (!order || (user && order.sellerId !== user.id && !can(user, 'orders'))) throw new NotFoundException('Order not found');
    // The timed job may: the seller did their part, the buyer just didn't accept yet.
    if (user) await this.assertSent(id);
    const res = await this.prisma.order.updateMany({
      where: { id, status: { in: ['PAID', 'SHIPPED'] } },
      data: { status: 'DELIVERED', deliveredAt: new Date() },
    });
    if (res.count !== 1) throw new ConflictException('This order is not awaiting delivery');
    const { autoConfirmDays } = await this.pricing.get();
    await this.realtime.notify(order.buyerId, {
      text: `Order ${order.code} is marked as delivered. Confirm that you have it, or tell us about a problem within ${autoConfirmDays} days.`,
      link: `/orders/${order.id}`,
      topic: 'orders',
    }, user?.id);
    this.realtime.usersChanged([order.buyerId, order.sellerId], 'orders');
    return user ? this.get(user, id) : order;
  }

  /** The buyer's half: everything is as agreed. Both sides have now confirmed, so the seller is paid. */
  async confirm(user: AuthUser, id: string) {
    const order = await this.prisma.order.findUnique({ where: { id } });
    if (!order || order.buyerId !== user.id) throw new NotFoundException('Order not found');
    if (order.status !== 'SHIPPED' && order.status !== 'DELIVERED') {
      throw new ConflictException('You can confirm once the seller has sent the order');
    }
    if (await this.prisma.ownershipTransfer.count({ where: { orderId: id, status: { not: 'ACCEPTED' } } })) throw new ConflictException('Accept the ownership first');
    await this.complete(id);
    await this.realtime.notify(order.sellerId, {
      text: `${user.displayName} confirmed order ${order.code}. Your payment is released.`,
      link: `/studio/orders/${order.id}`,
      topic: 'orders',
    }, user.id);
    return this.get(user, id);
  }

  /** Buyers who said nothing for the auto-confirm period after delivery count as satisfied. */
  async confirmSilent(): Promise<number> {
    const { autoConfirmDays } = await this.pricing.get();
    const due = await this.prisma.order.findMany({
      where: { status: 'DELIVERED', deliveredAt: { lt: new Date(Date.now() - autoConfirmDays * DAY) }, disputes: { none: { status: 'OPEN' } } },
      select: { id: true, code: true, buyerId: true, sellerId: true },
    });
    let done = 0;
    for (const o of due) {
      // A case opened this very moment wins; the order is looked at again next time.
      if (!(await this.complete(o.id).then(() => true, () => false))) continue;
      done++;
      const text = `Order ${o.code} was confirmed automatically, ${autoConfirmDays} days after delivery.`;
      await this.realtime.notify(o.buyerId, { text, link: `/orders/${o.id}`, topic: 'orders' });
      await this.realtime.notify(o.sellerId, { text: `${text} Your payment is released.`, link: `/studio/orders/${o.id}`, topic: 'orders' });
    }
    return done;
  }

  /** Releases the held payment to the seller, minus `refundCents` that went back to the buyer. */
  async complete(id: string, refundCents = 0, { decided = false } = {}) {
    const order = await this.prisma.$transaction(async (tx) => {
      // Locks the order, so a case can't be opened between this check and the release.
      const [row] = await tx.$queryRaw<{ status: OrderStatus }[]>`SELECT status FROM orders WHERE id = ${id}::uuid FOR UPDATE`;
      if (!row || !HELD.includes(row.status)) throw new ConflictException('This order was already settled');
      if (!decided && (await tx.dispute.count({ where: { orderId: id, status: 'OPEN' } }))) {
        throw new ConflictException('A case is open for this order. The payment stays held until it is decided.');
      }
      const now = new Date();
      const o = await tx.order.update({
        where: { id },
        data: { status: 'COMPLETED', confirmedAt: now, ...(refundCents ? { refundCents } : {}) },
      });
      if (!o.deliveredAt) await tx.order.update({ where: { id }, data: { deliveredAt: now } });
      await this.payouts.forOrder(o, refundCents, tx);
      await this.transfers.settle(tx, { orderId: id });
      return o;
    });
    this.realtime.usersChanged([order.buyerId, order.sellerId], 'orders');
    return order;
  }

  /** Seller cancels an order that hasn't shipped: full refund and the stock goes back on sale. */
  async cancelBySeller(user: AuthUser, id: string, reason?: string) {
    const order = await this.sellerOrder(user, id);
    if (order.status !== 'PAID') throw new ConflictException('Only orders that have not shipped can be cancelled');
    await this.assertNoOpenCase(id);
    await this.refundOrder(order, order.totalCents, 'CANCELLED', reason ?? 'Cancelled by the seller');
    await this.realtime.notify(order.buyerId, {
      text: `Order ${order.code} was cancelled by the artist and fully refunded.`,
      link: `/orders/${order.id}`,
      topic: 'orders',
    }, user.id);
    return this.get(user, id);
  }

  /** Shared by seller cancellations and dispute decisions. */
  async refundOrder(order: Order, amountCents: number, status: 'CANCELLED' | 'REFUNDED', reason: string) {
    await this.payments.refund(order.paymentRef, amountCents, reason);
    const items = await this.prisma.orderItem.findMany({ where: { orderId: order.id } });
    await this.prisma.$transaction(async (tx) => {
      await tx.order.update({
        where: { id: order.id },
        data: { status, refundCents: amountCents, ...(status === 'CANCELLED' ? { cancelledAt: new Date() } : {}) },
      });
      await this.payouts.cancel({ orderId: order.id }, tx);
      const ownerBack = await this.transfers.undo(tx, { orderId: order.id });
      // Unshipped stock goes back on sale, and so does an original whose seller owns it again.
      if (status === 'CANCELLED' || ownerBack) {
        for (const item of items) {
          if (!item.listingId || (item.type === 'DIGITAL' && !ownerBack)) continue;
          await tx.listing.update({ where: { id: item.listingId }, data: { soldCount: { decrement: item.quantity } } });
        }
        for (const artworkId of new Set(items.map((i) => i.artworkId).filter((x): x is string => !!x))) {
          const exists = await tx.artwork.findUnique({ where: { id: artworkId }, select: { id: true } });
          if (exists) await this.artworks.refreshPrice(artworkId, tx);
        }
      }
    });
    for (const topic of ['orders', 'ownership'] as const) this.realtime.usersChanged([order.buyerId, order.sellerId], topic);
  }

  /** Originals are not sent: the seller's device hands them over. */
  private async assertSent(orderId: string) {
    if (await this.prisma.ownershipTransfer.count({ where: { orderId } })) throw new ConflictException('This is a digital original: transfer its ownership instead. If you don’t see how, update the Tulio app.');
  }

  async review(user: AuthUser, id: string, dto: ReviewDto) {
    const order = await this.prisma.order.findUnique({ where: { id }, include: { items: true, reviews: true } });
    if (!order || order.buyerId !== user.id) throw new NotFoundException('Order not found');
    if (!['DELIVERED', 'COMPLETED'].includes(order.status)) throw new BadRequestException('You can review an order once it is delivered');
    if (order.reviews.length > 0) throw new ConflictException('You already reviewed this order');
    if (!order.sellerId) throw new BadRequestException('This seller is no longer on Tulio');
    const type = order.items[0]?.type ?? 'ORIGINAL';
    const review = await this.prisma.review.create({
      data: {
        authorId: user.id,
        artistId: order.sellerId,
        orderId: order.id,
        rating: dto.rating,
        body: plainText(dto.body),
        kind: type === 'ORIGINAL' ? 'Original' : type === 'PRINT' ? 'Print' : 'Digital',
      },
    });
    await this.realtime.notify(order.sellerId, {
      text: `${user.displayName} left a ${dto.rating}★ review on order ${order.code}`,
      link: `/studio`,
      push: 'social',
    }, user.id);
    return review;
  }

  private async assertNoOpenCase(orderId: string) {
    if (await this.prisma.dispute.count({ where: { orderId, status: 'OPEN' } })) {
      throw new ConflictException('A case is open for this order. It has to be decided first.');
    }
  }

  private async sellerOrder(user: AuthUser, id: string) {
    const order = await this.prisma.order.findUnique({ where: { id } });
    if (!order || order.sellerId !== user.id) throw new NotFoundException('Order not found');
    return order;
  }

  /** Staff-only: buyer/seller guards bypassed, used from the admin panel. */
  async adminRefund(user: AuthUser, id: string, reason: string) {
    const order = await this.prisma.order.findUnique({ where: { id } });
    if (!order) throw new NotFoundException('Order not found');
    if (['REFUNDED', 'CANCELLED'].includes(order.status)) throw new ConflictException('This order was already refunded');
    if (!HELD.includes(order.status)) throw new ConflictException('The payment was already released to the seller');
    await this.assertNoOpenCase(id);
    const status = order.shippedAt ? 'REFUNDED' : 'CANCELLED';
    await this.refundOrder(order, order.totalCents, status, reason);
    await this.realtime.notify(order.buyerId, {
      text: `Order ${order.code} was refunded by Tulio support.`,
      link: `/orders/${order.id}`,
    });
    await this.realtime.notify(order.sellerId, {
      text: `Order ${order.code} was refunded by Tulio support.`,
      link: `/studio/orders/${order.id}`,
    });
    return this.get(user, id);
  }
}
