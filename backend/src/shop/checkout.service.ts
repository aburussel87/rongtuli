import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import type { DiscountCode, Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../database/prisma.service';
import { PaymentsService } from '../payments/payments.service';
import { RealtimeService } from '../realtime/realtime.service';
import { feesFor } from '../pricing/fees';
import { PricingService } from '../pricing/pricing.service';
import type { AuthUser } from '../common/interfaces/auth-user.interface';
import { formatMoney, percentOf } from '../common/utils/money';
import { ArtworksService } from '../artworks/artworks.service';
import { TransfersService } from '../ownership/transfers.service';
import { isAvailable } from '../artworks/artwork.mapper';
import { isPublicArtwork } from '../artworks/visible';
import type { CheckoutDto, CheckoutItemDto, QuoteDto } from './dto/shop.dto';

const lineInclude = {
  artwork: {
    select: {
      id: true,
      slug: true,
      title: true,
      status: true,
      artistId: true,
      hiddenByPlan: true,
      artist: { select: { id: true, username: true, displayName: true, isActive: true } },
      images: { orderBy: { position: 'asc' as const }, take: 1, select: { url: true } },
      original: { select: { ownerId: true, transfers: { where: { status: { in: ['WAITING' as const, 'OFFERED' as const] } }, select: { id: true } } } },
    },
  },
} satisfies Prisma.ListingInclude;

type ListingRow = Prisma.ListingGetPayload<{ include: typeof lineInclude }>;

interface Line {
  listing: ListingRow;
  quantity: number;
}

/** Digital work whose original is locked: its owner changes, instead of a file being downloaded. */
const isLocked = (l: ListingRow) => l.type === 'DIGITAL' && !!l.artwork.original;
/** One order for each seller, and one for each original that changes hands: each is delivered in its own way. */
const orderKey = (l: ListingRow) => (isLocked(l) ? l.id : l.artwork.artistId);

export interface CheckoutResult {
  checkoutId: string;
  paymentMode: string;
  totalCents: number;
  orders: { id: string; number: number; code: string; status: string; totalCents: number }[];
  /** True when this answer is a repeat of an earlier, already-paid checkout. */
  replayed?: boolean;
}

@Injectable()
export class CheckoutService {
  private readonly logger = new Logger(CheckoutService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly payments: PaymentsService,
    private readonly realtime: RealtimeService,
    private readonly pricing: PricingService,
    private readonly artworks: ArtworksService,
    private readonly transfers: TransfersService,
  ) {}

  // ───────────── Cart ─────────────

  async cart(user: AuthUser) {
    const rows = await this.prisma.cartItem.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'asc' },
      include: { listing: { include: lineInclude } },
    });
    const items = rows.map((r) => {
      const l = r.listing;
      const purchasable = this.purchasable(l, user);
      return {
        id: r.id,
        quantity: r.quantity,
        listingId: l.id,
        type: l.type,
        name: l.name,
        details: l.details,
        priceCents: l.priceCents,
        shippingCents: l.shippingCents,
        remaining: l.editionSize === null ? null : Math.max(0, l.editionSize - l.soldCount),
        ownership: isLocked(l),
        available: purchasable === null,
        problem: purchasable,
        artwork: { id: l.artwork.id, slug: l.artwork.slug, title: l.artwork.title, imageUrl: l.artwork.images[0]?.url ?? null },
        artist: { id: l.artwork.artist.id, username: l.artwork.artist.username, displayName: l.artwork.artist.displayName, isActive: l.artwork.artist.isActive },
      };
    });
    const live = items.filter((i) => i.available);
    return {
      items,
      subtotalCents: live.reduce((s, i) => s + i.priceCents * i.quantity, 0),
      shippingCents: live.reduce((s, i) => s + i.shippingCents * i.quantity, 0),
    };
  }

  async addToCart(user: AuthUser, listingId: string, quantity = 1) {
    const listing = await this.prisma.listing.findUnique({ where: { id: listingId }, include: lineInclude });
    if (!listing) throw new NotFoundException('This item is no longer available');
    const problem = this.purchasable(listing, user);
    if (problem) throw new BadRequestException(problem);
    const existing = await this.prisma.cartItem.findUnique({
      where: { userId_listingId: { userId: user.id, listingId } },
    });
    const qty = Math.min((existing?.quantity ?? 0) + quantity, this.maxQuantity(listing));
    await this.prisma.cartItem.upsert({
      where: { userId_listingId: { userId: user.id, listingId } },
      update: { quantity: qty },
      create: { userId: user.id, listingId, quantity: qty },
    });
    return this.cart(user);
  }

  async updateCart(user: AuthUser, id: string, quantity: number) {
    const item = await this.prisma.cartItem.findFirst({ where: { id, userId: user.id }, include: { listing: true } });
    if (!item) throw new NotFoundException('Cart item not found');
    const max = this.maxQuantity(item.listing);
    if (quantity > max) throw new BadRequestException(`Only ${max} available`);
    await this.prisma.cartItem.update({ where: { id }, data: { quantity } });
    return this.cart(user);
  }

  async removeFromCart(user: AuthUser, id: string) {
    await this.prisma.cartItem.deleteMany({ where: { id, userId: user.id } });
    return this.cart(user);
  }

  // ───────────── Quote & checkout ─────────────

  async quote(user: AuthUser, dto: QuoteDto) {
    const lines = await this.resolveLines(user, dto.items);
    const discount = await this.findDiscount(dto.discountCode);
    return this.price(lines, discount);
  }

  /** Checkouts in progress, by idempotency key: a retry arriving mid-flight waits for the first. */
  private readonly inFlight = new Map<string, Promise<CheckoutResult>>();

  /**
   * Pays for the given items. With an `Idempotency-Key` (a UUID the browser makes per attempt),
   * repeating the request (double-click, network retry) returns the first result instead of
   * charging again. The key becomes the checkout ID stored on the orders.
   */
  async checkout(user: AuthUser, dto: CheckoutDto, idempotencyKey?: string): Promise<CheckoutResult> {
    if (!idempotencyKey) return this.runCheckout(user, dto, randomUUID());
    const key = `${user.id}:${idempotencyKey}`;
    const running = this.inFlight.get(key);
    if (running) return running;
    const done = await this.previousCheckout(user.id, idempotencyKey);
    if (done) return done;
    const p = this.runCheckout(user, dto, idempotencyKey).finally(() => this.inFlight.delete(key));
    this.inFlight.set(key, p);
    return p;
  }

  private async previousCheckout(buyerId: string, checkoutId: string): Promise<CheckoutResult | null> {
    const orders = await this.prisma.order.findMany({
      where: { checkoutId, buyerId },
      orderBy: { number: 'asc' },
      select: { id: true, number: true, code: true, status: true, totalCents: true },
    });
    if (!orders.length) return null;
    return { checkoutId, paymentMode: this.payments.mode, totalCents: orders.reduce((n, o) => n + o.totalCents, 0), orders, replayed: true };
  }

  private async runCheckout(user: AuthUser, dto: CheckoutDto, checkoutId: string): Promise<CheckoutResult> {
    if (!user.adultConfirmed) throw new ForbiddenException('Confirm you are 18 or older to buy on Tulio');
    const lines = await this.resolveLines(user, dto.items);
    const needsShipping = lines.some((l) => l.listing.type !== 'DIGITAL');
    if (needsShipping && !dto.shipping) throw new BadRequestException('A shipping address is required for physical items');

    const discount = await this.findDiscount(dto.discountCode);
    const priced = await this.price(lines, discount);

    // Test provider: one charge for the whole checkout. A live provider would authorise here
    // and capture after the stock reservation below succeeds.
    const payment = await this.payments.charge({
      amountCents: priced.totalCents,
      description: `Checkout of ${lines.length} item(s)`,
      buyerId: user.id,
    });

    let orders;
    try {
      orders = await this.prisma.$transaction(async (tx) => {
        // Reserve stock atomically: the conditional update fails if someone else bought the last one.
        for (const { listing, quantity } of lines) {
          if (listing.editionSize === null) {
            await tx.listing.update({ where: { id: listing.id }, data: { soldCount: { increment: quantity } } });
            continue;
          }
          const res = await tx.listing.updateMany({
            where: { id: listing.id, OR: [{ isActive: true }, { reservedForId: user.id }], soldCount: { lte: listing.editionSize - quantity } },
            data: { soldCount: { increment: quantity } },
          });
          if (res.count !== 1) {
            throw new ConflictException(`Sorry, “${listing.artwork.title}” (${listing.name}) just sold out`);
          }
        }

        const created = [];
        for (const group of priced.sellers) {
          const sellerLines = lines.filter((l) => orderKey(l.listing) === group.key);
          // Older downloads are there at once. An original waits for its seller to hand it over.
          const allDigital = sellerLines.every((l) => l.listing.type === 'DIGITAL' && !isLocked(l.listing));
          const now = new Date();
          const order = await tx.order.create({
            data: {
              checkoutId,
              buyerId: user.id,
              sellerId: group.sellerId,
              status: allDigital ? 'DELIVERED' : 'PAID',
              deliveredAt: allDigital ? now : null,
              subtotalCents: group.subtotalCents,
              discountCents: group.discountCents,
              shippingCents: group.shippingCents,
              totalCents: group.totalCents,
              platformFeeCents: group.fees.sellerCents,
              buyerFeeCents: group.fees.buyerCents,
              paymentFeeCents: group.fees.paymentCents,
              discountCodeId: discount?.id,
              contactEmail: dto.contactEmail,
              ...(sellerLines.some((l) => l.listing.type !== 'DIGITAL') && dto.shipping
                ? {
                    shipName: dto.shipping.name,
                    shipStreet: dto.shipping.street,
                    shipCity: dto.shipping.city,
                    shipPostcode: dto.shipping.postcode,
                    shipCountry: dto.shipping.country,
                  }
                : {}),
              paymentRef: payment.ref,
              items: {
                create: sellerLines.map(({ listing, quantity }) => ({
                  listingId: listing.id,
                  artworkId: listing.artwork.id,
                  artworkTitle: listing.artwork.title,
                  listingName: listing.name,
                  type: listing.type,
                  unitPriceCents: listing.priceCents,
                  quantity,
                  imageUrl: listing.artwork.images[0]?.url ?? null,
                })),
              },
            },
          });
          for (const l of sellerLines) if (isLocked(l.listing)) await this.transfers.open(tx, { id: order.id, buyerId: user.id, sellerId: group.sellerId }, l.listing.artwork.id);
          created.push({ ...order, title: sellerLines[0].listing.artwork.title, locked: isLocked(sellerLines[0].listing) });
        }

        await tx.cartItem.deleteMany({
          where: { userId: user.id, listingId: { in: lines.map((l) => l.listing.id) } },
        });
        for (const artworkId of new Set(lines.map((l) => l.listing.artwork.id))) {
          await this.artworks.refreshPrice(artworkId, tx);
        }
        return created;
      });
    } catch (err) {
      await this.payments.refund(payment.ref, priced.totalCents, 'checkout failed');
      throw err;
    }

    for (const order of orders) {
      await this.realtime.notify(
        order.sellerId,
        {
          text: order.locked
            ? `“${order.title}” is sold and paid (${formatMoney(order.totalCents)}, held by Tulio). Hand over its ownership now.`
            : `New order ${order.code}: ${order.title} (${formatMoney(order.totalCents)})`,
          link: `/studio/orders/${order.id}`,
          topic: 'orders',
        },
        user.id,
      );
      this.realtime.usersChanged([order.sellerId], 'orders');
      if (order.locked) this.realtime.usersChanged([order.sellerId, user.id], 'ownership');
    }
    for (const topic of ['cart', 'orders'] as const) this.realtime.usersChanged([user.id], topic);
    this.realtime.staffChanged('orders');

    return {
      checkoutId,
      paymentMode: this.payments.mode,
      totalCents: priced.totalCents,
      orders: orders.map((o) => ({ id: o.id, number: o.number, code: o.code, status: o.status, totalCents: o.totalCents })),
    };
  }

  // ───────────── Helpers ─────────────

  private async resolveLines(user: AuthUser, items?: CheckoutItemDto[]): Promise<Line[]> {
    let wanted: CheckoutItemDto[];
    if (items) {
      wanted = items;
    } else {
      const cart = await this.prisma.cartItem.findMany({ where: { userId: user.id } });
      wanted = cart.map((c) => ({ listingId: c.listingId, quantity: c.quantity }));
    }
    if (wanted.length === 0) throw new BadRequestException('Your cart is empty');

    const ids = [...new Set(wanted.map((w) => w.listingId))];
    const listings = await this.prisma.listing.findMany({ where: { id: { in: ids } }, include: lineInclude });
    return ids.map((id) => {
      const listing = listings.find((l) => l.id === id);
      if (!listing) throw new NotFoundException('One of the items is no longer available');
      const quantity = wanted.filter((w) => w.listingId === id).reduce((s, w) => s + w.quantity, 0);
      const problem = this.purchasable(listing, user);
      if (problem) throw new BadRequestException(`“${listing.artwork.title}”: ${problem}`);
      if (quantity > this.maxQuantity(listing)) {
        throw new BadRequestException(`Only ${this.maxQuantity(listing)} of “${listing.artwork.title}” (${listing.name}) available`);
      }
      return { listing, quantity };
    });
  }

  /** Null when the listing can be bought by this user, otherwise the reason it can't. */
  private purchasable(l: ListingRow, user: AuthUser): string | null {
    if ((!l.isActive && l.reservedForId !== user.id) || !isPublicArtwork(l.artwork)) return 'This item is no longer for sale';
    if (!isAvailable(l)) return 'Sold out';
    // Its original has one owner, whatever the listing says.
    if (isLocked(l) && (l.artwork.original!.ownerId !== l.artwork.artistId || l.artwork.original!.transfers.length)) return 'Sold out';
    if (l.artwork.artistId === user.id) return "You can't buy your own work";
    return null;
  }

  private maxQuantity(l: { type: string; editionSize: number | null; soldCount: number }): number {
    if (l.type === 'ORIGINAL' || l.type === 'DIGITAL') return 1;
    return l.editionSize === null ? 20 : Math.max(0, Math.min(20, l.editionSize - l.soldCount));
  }

  private async findDiscount(code?: string): Promise<DiscountCode | null> {
    if (!code) return null;
    const discount = await this.prisma.discountCode.findUnique({ where: { code } });
    if (!discount || !discount.isActive || (discount.expiresAt && discount.expiresAt < new Date())) {
      throw new BadRequestException('That discount code is not valid');
    }
    return discount;
  }

  /** Prices the lines per seller (one order each), fees included. Discounts apply to item prices, not shipping. */
  private async price(lines: Line[], discount: DiscountCode | null) {
    const [rules, regular, compare] = await Promise.all([this.pricing.get(), this.pricing.regular(), this.pricing.crossedOut()]);
    const usual = {
      ...regular,
      protectFeeBps: Math.max(regular.protectFeeBps, compare.protectFeeBps),
      paymentFeeBps: Math.max(regular.paymentFeeBps, compare.paymentFeeBps),
    };
    const keys = [...new Set(lines.map((l) => orderKey(l.listing)))];
    const sellers = keys.map((key) => {
      const own = lines.filter((l) => orderKey(l.listing) === key);
      const subtotalCents = own.reduce((s, l) => s + l.listing.priceCents * l.quantity, 0);
      const shippingCents = own.reduce((s, l) => s + l.listing.shippingCents * l.quantity, 0);
      const discountCents = discount ? percentOf(subtotalCents, discount.percentOff) : 0;
      const beforeFees = subtotalCents - discountCents + shippingCents;
      const fees = feesFor(rules, subtotalCents - discountCents, beforeFees);
      return {
        key,
        sellerId: own[0].listing.artwork.artistId,
        sellerName: own[0].listing.artwork.artist.displayName,
        subtotalCents,
        shippingCents,
        discountCents,
        fees,
        feeCents: fees.buyerCents,
        /** The fees without a free period or lower prices, to show crossed out. */
        usualFees: feesFor(usual, subtotalCents - discountCents, beforeFees),
        totalCents: beforeFees + fees.buyerCents,
      };
    });
    const sum = (k: 'subtotalCents' | 'shippingCents' | 'discountCents' | 'feeCents' | 'totalCents') =>
      sellers.reduce((s, x) => s + x[k], 0);
    return {
      items: lines.map(({ listing, quantity }) => ({
        listingId: listing.id,
        quantity,
        type: listing.type,
        name: listing.name,
        priceCents: listing.priceCents,
        shippingCents: listing.shippingCents,
        returnDays: listing.returnDays,
        /** Bought like a painting: one owner, handed over by the seller. */
        ownership: isLocked(listing),
        artwork: {
          id: listing.artwork.id,
          slug: listing.artwork.slug,
          title: listing.artwork.title,
          imageUrl: listing.artwork.images[0]?.url ?? null,
        },
        artist: { username: listing.artwork.artist.username, displayName: listing.artwork.artist.displayName },
      })),
      sellers,
      discount: discount ? { code: discount.code, percentOff: discount.percentOff } : null,
      needsShipping: lines.some((l) => l.listing.type !== 'DIGITAL'),
      subtotalCents: sum('subtotalCents'),
      shippingCents: sum('shippingCents'),
      discountCents: sum('discountCents'),
      /** Shown before paying: what the buyer pays on top of the price. */
      feeCents: sum('feeCents'),
      regularFeeCents: sellers.reduce((s, x) => s + x.usualFees.buyerCents, 0),
      totalCents: sum('totalCents'),
    };
  }
}
