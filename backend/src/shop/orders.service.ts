import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { Order, Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { PaymentsService } from '../payments/payments.service';
import { PayoutsService } from '../payouts/payouts.service';
import { RealtimeService } from '../realtime/realtime.service';
import { ArtworksService } from '../artworks/artworks.service';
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
} satisfies Prisma.OrderInclude;

type OrderRow = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly payments: PaymentsService,
    private readonly payouts: PayoutsService,
    private readonly realtime: RealtimeService,
    private readonly artworks: ArtworksService,
  ) {}

  /** Shapes an order for the viewer. Buyers never see the seller's fee; sellers see their payout. */
  toDto(o: OrderRow, viewer?: AuthUser) {
    const asSeller = viewer?.id === o.sellerId || can(viewer, 'orders');
    const { paymentRef, platformFeeCents, payouts, ...rest } = o;
    return {
      ...rest,
      items: o.items.map(({ listing, ...i }) => ({ ...i, artworkSlug: listing?.artwork.slug ?? null })),
      ...(asSeller
        ? { platformFeeCents, payoutCents: o.subtotalCents - platformFeeCents + o.shippingCents, payouts }
        : {}),
      ...(can(viewer, 'orders') ? { paymentRef } : {}),
      canReview: viewer?.id === o.buyerId && ['DELIVERED', 'COMPLETED'].includes(o.status) && o.reviews.length === 0,
      canDispute:
        (viewer?.id === o.buyerId || viewer?.id === o.sellerId) &&
        !!o.deliveredAt &&
        Date.now() - o.deliveredAt.getTime() < 30 * 86_400_000 &&
        !o.disputes.some((d) => d.status === 'OPEN') &&
        !['REFUNDED', 'CANCELLED'].includes(o.status),
    };
  }

  private filters(q: OrdersQueryDto): Prisma.OrderWhereInput {
    const n = q.q ? Number(q.q.replace(/^#/, '')) : NaN;
    return {
      ...(q.status ? { status: q.status } : {}),
      ...(q.q
        ? {
            OR: [
              ...(Number.isInteger(n) ? [{ number: n }] : []),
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
    return paginate(rows.map((o) => this.toDto(o, user)), total, q.page, q.limit);
  }

  async sales(user: AuthUser, q: OrdersQueryDto) {
    const where = { sellerId: user.id, ...this.filters(q) };
    const [rows, total] = await Promise.all([
      this.prisma.order.findMany({ where, orderBy: { createdAt: 'desc' }, include: orderInclude, ...skipTake(q.page, q.limit) }),
      this.prisma.order.count({ where }),
    ]);
    return paginate(rows.map((o) => this.toDto(o, user)), total, q.page, q.limit);
  }

  async adminList(q: OrdersQueryDto, viewer: AuthUser) {
    const where = this.filters(q);
    const [rows, total] = await Promise.all([
      this.prisma.order.findMany({ where, orderBy: { createdAt: 'desc' }, include: orderInclude, ...skipTake(q.page, q.limit) }),
      this.prisma.order.count({ where }),
    ]);
    return paginate(rows.map((o) => this.toDto(o, viewer)), total, q.page, q.limit);
  }

  async get(user: AuthUser, id: string) {
    const order = await this.prisma.order.findUnique({ where: { id }, include: orderInclude });
    if (!order || (order.buyerId !== user.id && order.sellerId !== user.id && !can(user, 'orders'))) {
      throw new NotFoundException('Order not found');
    }
    return this.toDto(order, user);
  }

  async ship(user: AuthUser, id: string, dto: ShipOrderDto) {
    const order = await this.sellerOrder(user, id);
    if (order.status !== 'PAID') throw new ConflictException('Only paid orders can be marked as shipped');
    await this.prisma.order.update({
      where: { id },
      data: { status: 'SHIPPED', shippedAt: new Date(), carrier: dto.carrier, trackingNumber: dto.trackingNumber },
    });
    await this.realtime.notify(order.buyerId, {
      text: `Order #${order.number} has shipped (${dto.carrier} ${dto.trackingNumber})`,
      link: `/orders/${order.id}`,
      topic: 'orders',
    }, user.id);
    this.realtime.usersChanged([order.buyerId, order.sellerId], 'orders');
    return this.get(user, id);
  }

  /** Buyer confirms delivery (or staff, or the auto-delivery job). Starts the payout clock. */
  async markDelivered(user: AuthUser | null, id: string) {
    const order = await this.prisma.order.findUnique({ where: { id } });
    if (!order) throw new NotFoundException('Order not found');
    if (user && order.buyerId !== user.id && !can(user, 'orders')) throw new NotFoundException('Order not found');
    if (order.status !== 'SHIPPED' && order.status !== 'PAID') {
      throw new ConflictException('This order is not awaiting delivery');
    }
    const updated = await this.prisma.$transaction(async (tx) => {
      const o = await tx.order.update({ where: { id }, data: { status: 'DELIVERED', deliveredAt: new Date() } });
      await this.payouts.forDeliveredOrder(o, tx);
      return o;
    });
    await this.realtime.notify(order.sellerId, {
      text: `Order #${order.number} was delivered. Your payout is on its way.`,
      link: `/studio/orders/${order.id}`,
      topic: 'orders',
    }, user?.id);
    this.realtime.usersChanged([order.buyerId, order.sellerId], 'orders');
    return user ? this.get(user, updated.id) : updated;
  }

  /** Seller cancels an order that hasn't shipped: full refund and the stock goes back on sale. */
  async cancelBySeller(user: AuthUser, id: string, reason?: string) {
    const order = await this.sellerOrder(user, id);
    if (order.status !== 'PAID') throw new ConflictException('Only orders that have not shipped can be cancelled');
    await this.refundOrder(order, order.totalCents, 'CANCELLED', reason ?? 'Cancelled by the seller');
    await this.realtime.notify(order.buyerId, {
      text: `Order #${order.number} was cancelled by the artist and fully refunded.`,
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
      // Unshipped stock goes back on sale.
      if (status === 'CANCELLED') {
        for (const item of items) {
          if (!item.listingId || item.type === 'DIGITAL') continue;
          await tx.listing.update({ where: { id: item.listingId }, data: { soldCount: { decrement: item.quantity } } });
        }
        for (const artworkId of new Set(items.map((i) => i.artworkId).filter((x): x is string => !!x))) {
          const exists = await tx.artwork.findUnique({ where: { id: artworkId }, select: { id: true } });
          if (exists) await this.artworks.refreshPrice(artworkId, tx);
        }
      }
    });
    this.realtime.usersChanged([order.buyerId, order.sellerId], 'orders');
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
      text: `${user.displayName} left a ${dto.rating}★ review on order #${order.number}`,
      link: `/studio`,
      push: 'social',
    }, user.id);
    return review;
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
    const status = order.shippedAt ? 'REFUNDED' : 'CANCELLED';
    await this.refundOrder(order, order.totalCents, status, reason);
    await this.realtime.notify(order.buyerId, {
      text: `Order #${order.number} was refunded by Tulio support.`,
      link: `/orders/${order.id}`,
    });
    await this.realtime.notify(order.sellerId, {
      text: `Order #${order.number} was refunded by Tulio support.`,
      link: `/studio/orders/${order.id}`,
    });
    return this.get(user, id);
  }
}
