import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, type OrderStatus } from '@prisma/client';
import { can, type AuthUser } from '../common/interfaces/auth-user.interface';
import { dayText } from '../common/utils/day';
import { formatMoney } from '../common/utils/money';
import { paginate } from '../common/utils/pagination';
import { PrismaService } from '../database/prisma.service';
import { linkOf } from '../ownership/signed';
import { PaymentsService } from '../payments/payments.service';
import { printedOf, type Extra } from './printed';
import type { Receipt, ReceiptKind } from './receipt';

const person = { select: { id: true, username: true, displayName: true } } as const;
type Person = { username: string; displayName: string } | null;

const TULIO = { role: 'Paid to', name: 'Tulio', username: null };
const party = (role: string, p: Person) => ({ role, name: p?.displayName ?? 'A former member', username: p?.username ?? null });
const time = (d: Date) => `${d.toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Dhaka' })}, Bangladesh time`;
const addressOf = (o: { shipName: string | null; shipStreet: string | null; shipCity: string | null; shipPostcode: string | null; shipCountry: string | null }) =>
  o.shipName ? [o.shipName, o.shipStreet, [o.shipCity, o.shipPostcode].filter(Boolean).join(' '), o.shipCountry].filter((l): l is string => !!l) : null;
/** A long hash in groups, so two people can compare it. */
const grouped = (hash: string) => (hash.slice(0, 32).match(/.{4}/g) ?? []).join(' ');
const extra = (label: string, cents: number, sign = '') => (cents ? [{ label, amount: `${sign}${formatMoney(cents)}` }] : []);

const ORDER_MONEY: Record<OrderStatus, string> = {
  PAID: 'Paid. Tulio holds the money.',
  SHIPPED: 'Paid. Tulio holds the money.',
  DELIVERED: 'Paid. Tulio holds the money until the buyer confirms.',
  COMPLETED: 'Paid and released to the seller.',
  CANCELLED: 'Cancelled and refunded.',
  REFUNDED: 'Refunded.',
};

type Facts = Omit<Receipt, 'kind' | 'id' | 'madeAt' | 'test' | 'at' | 'printed'> & { at: Date; extra?: Extra };
interface Row {
  kind: ReceiptKind;
  id: string;
  title: string;
  amount: number | null;
  /** Money that came in: a sale. */
  incoming: boolean;
  at: Date;
}

const FORM = { HARD_COPY: 'Hard copy', DIGITAL: 'Digital original' };

/** Receipts are written new from the payment every time somebody looks, so they always say how it stands now. */
@Injectable()
export class ReceiptsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly payments: PaymentsService,
  ) {}

  /** Everything someone paid, sold, received or handed over, newest first. */
  async mine(user: AuthUser, page: number, limit: number) {
    const all = Prisma.sql`
      SELECT 'order' AS kind, o.id, 'Order ' || o.code AS title, CASE WHEN o.buyer_id = ${user.id}::uuid THEN o.total_cents ELSE o.subtotal_cents - o.platform_fee_cents + o.shipping_cents END AS amount,
        COALESCE(o.buyer_id <> ${user.id}::uuid, true) AS incoming, o.created_at AS at
      FROM orders o WHERE o.buyer_id = ${user.id}::uuid OR o.seller_id = ${user.id}::uuid
      UNION ALL
      SELECT 'commission', c.id, 'Commission #' || c.number, CASE WHEN c.buyer_id = ${user.id}::uuid THEN c.paid_cents + c.buyer_fee_cents ELSE c.paid_cents - COALESCE(c.platform_fee_cents, 0) END,
        COALESCE(c.buyer_id <> ${user.id}::uuid, true), COALESCE(c.paid_at, c.deposit_paid_at, c.created_at)
      FROM commissions c WHERE c.paid_cents > 0 AND (c.buyer_id = ${user.id}::uuid OR c.artist_id = ${user.id}::uuid)
      UNION ALL
      SELECT 'plan', p.id, 'Artist plan, 1 month', p.amount_cents, false, p.created_at FROM plan_payments p WHERE p.user_id = ${user.id}::uuid AND p.amount_cents > 0
      UNION ALL
      SELECT 'credits', e.id, e.delta || ' job credits', e.amount_cents, false, e.created_at FROM credit_entries e WHERE e.user_id = ${user.id}::uuid AND e.reason = 'PURCHASE' AND e.amount_cents > 0
      UNION ALL
      SELECT 'promotion', p.id, 'Promotion, ' || p.days || CASE WHEN p.days = 1 THEN ' day' ELSE ' days' END, p.total_cents, false, p.created_at FROM promotions p WHERE p.owner_id = ${user.id}::uuid AND p.total_cents > 0
      UNION ALL
      SELECT 'transfer', t.id, 'Ownership of “' || COALESCE(a.title, c.title) || '”', NULL, false, t.accepted_at
      FROM ownership_transfers t JOIN originals g ON g.id = t.original_id LEFT JOIN artworks a ON a.id = g.artwork_id LEFT JOIN commissions c ON c.id = g.commission_id
      WHERE t.accepted_at IS NOT NULL AND (t.from_id = ${user.id}::uuid OR t.to_id = ${user.id}::uuid)`;
    const [rows, [{ total }]] = await Promise.all([
      this.prisma.$queryRaw<Row[]>`SELECT * FROM (${all}) r ORDER BY at DESC, id LIMIT ${limit} OFFSET ${(page - 1) * limit}`,
      this.prisma.$queryRaw<[{ total: number }]>`SELECT count(*)::int AS total FROM (${all}) r`,
    ]);
    return paginate(
      rows.map(({ amount, ...r }) => ({ ...r, amountCents: amount })),
      total,
      page,
      limit,
    );
  }

  async get(user: AuthUser, kind: ReceiptKind, id: string): Promise<Receipt> {
    const found = await this[kind](user, id);
    if (!found) throw new NotFoundException('There is no receipt here');
    const { extra: more, ...facts } = found;
    return { ...facts, printed: printedOf(facts, more), kind, id, at: time(facts.at), madeAt: time(new Date()), test: this.payments.mode === 'test' };
  }

  private async order(user: AuthUser, id: string): Promise<Facts | null> {
    const o = await this.prisma.order.findUnique({ where: { id }, include: { items: true, buyer: person, seller: person } });
    if (!o || !this.allowed(user, o.buyerId, o.sellerId, 'orders')) return null;
    const selling = o.sellerId === user.id;
    return {
      title: selling ? 'Sale receipt' : 'Payment receipt',
      number: `Order ${o.code}`,
      at: o.createdAt,
      people: [party('Paid by', o.buyer), party('Seller', o.seller)],
      lines: o.items.map((i) => ({ text: i.artworkTitle, note: `${i.listingName}${i.quantity > 1 ? ` × ${i.quantity}` : ''}`, amount: formatMoney(i.unitPriceCents * i.quantity) })),
      totals: selling
        ? [
            ...extra('Shipping', o.shippingCents),
            ...extra('Fees', o.platformFeeCents, '−'),
            { label: 'You earn', amount: formatMoney(o.subtotalCents - o.platformFeeCents + o.shippingCents), strong: true },
            ...extra('Refunded to the buyer', o.refundCents ?? 0),
          ]
        : [
            ...extra('Discount', o.discountCents, '−'),
            ...extra('Shipping', o.shippingCents),
            ...extra('Fees', o.buyerFeeCents),
            { label: 'Total paid', amount: formatMoney(o.totalCents), strong: true },
            ...extra('Refunded', o.refundCents ?? 0),
          ],
      facts: this.paymentFacts(o.paymentRef),
      extra: { shipTo: addressOf(o), lines: o.items.map((i) => ({ note: i.listingName, quantity: i.quantity, unit: formatMoney(i.unitPriceCents) })) },
      status: ORDER_MONEY[o.status],
    };
  }

  private async commission(user: AuthUser, id: string): Promise<Facts | null> {
    const c = await this.prisma.commission.findUnique({ where: { id }, include: { buyer: person, artist: person } });
    if (!c || !c.paidCents || !this.allowed(user, c.buyerId, c.artistId, 'commissions')) return null;
    const selling = c.artistId === user.id;
    const fee = c.platformFeeCents ?? 0;
    return {
      title: selling ? 'Sale receipt' : 'Payment receipt',
      number: `Commission #${c.number}`,
      at: c.paidAt ?? c.depositPaidAt ?? c.createdAt,
      people: [party('Paid by', c.buyer), party('Artist', c.artist)],
      lines: [{ text: c.title, note: [c.packageName, c.form && FORM[c.form]].filter(Boolean).join(' · '), amount: formatMoney(c.paidCents) }],
      totals: selling
        ? [...extra('Fees', fee, '−'), { label: 'You earn', amount: formatMoney(c.paidCents - fee), strong: true }, ...extra('Refunded to the buyer', c.refundCents ?? 0)]
        : [...extra('Fees', c.buyerFeeCents), { label: 'Total paid', amount: formatMoney(c.paidCents + c.buyerFeeCents), strong: true }, ...extra('Refunded', c.refundCents ?? 0)],
      facts: this.paymentFacts(c.paymentRef),
      extra: { shipTo: addressOf(c) },
      status: c.status === 'CANCELLED' ? (c.incompleteAt ? 'Not finished in time. Refunded.' : 'Cancelled.') : c.status === 'COMPLETED' ? 'Paid and released to the artist.' : 'Paid. Tulio holds the money until the buyer confirms.',
    };
  }

  private async plan(user: AuthUser, id: string): Promise<Facts | null> {
    const p = await this.prisma.planPayment.findFirst({ where: { id, userId: user.id, amountCents: { gt: 0 } }, include: { user: person } });
    return p && this.own(p.user, 'Artist plan', p.createdAt, p.amountCents, 0, { text: 'Tulio artist plan', note: `${dayText(p.periodStart)} to ${dayText(p.periodEnd)}` }, p.paymentRef);
  }

  private async credits(user: AuthUser, id: string): Promise<Facts | null> {
    const e = await this.prisma.creditEntry.findFirst({ where: { id, userId: user.id, reason: 'PURCHASE', amountCents: { gt: 0 } }, include: { user: person } });
    return e && this.own(e.user, 'Job credits', e.createdAt, e.amountCents, 0, { text: `${e.delta} job credits`, note: 'For applying on the jobs board' }, e.paymentRef);
  }

  private async promotion(user: AuthUser, id: string): Promise<Facts | null> {
    const p = await this.prisma.promotion.findFirst({
      where: { id, ownerId: user.id, totalCents: { gt: 0 } },
      include: { owner: person, artwork: { select: { title: true } }, job: { select: { title: true } } },
    });
    const what = p && (p.artwork?.title ?? p.job?.title ?? p.headline ?? 'Artist’s profile');
    return p && this.own(p.owner, 'Promotion', p.createdAt, p.totalCents, p.refundCents, { text: what!, note: p.days === 1 ? '1 day' : `${p.days} days` }, p.paymentRef);
  }

  /** Who had the original, who has it now and how to check that: never a key. */
  private async transfer(user: AuthUser, id: string): Promise<Facts | null> {
    const t = await this.prisma.ownershipTransfer.findUnique({
      where: { id },
      include: { from: person, to: person, order: { select: { code: true } }, commission: { select: { number: true, title: true, artist: person } }, original: { select: { fileHash: true, records: { orderBy: { number: 'asc' } }, artwork: { select: { title: true, artist: person } } } } },
    });
    if (!t?.acceptedAt || !this.allowed(user, t.toId, t.fromId, 'orders')) return null;
    const { records, fileHash } = t.original;
    const work = (t.original.artwork ?? t.commission)!;
    const record = records.find((r) => r.signature === t.signature && r.event === 'TRANSFERRED');
    return {
      title: 'Ownership receipt',
      number: record ? `Transfer ${record.number - 1}` : 'Transfer',
      at: t.acceptedAt,
      people: [party('New owner', t.to), party('Handed over by', t.from), party('Artist', work.artist)],
      lines: [{ text: work.title, note: 'Digital original, 1 of 1', amount: null }],
      totals: [],
      facts: [
        { label: 'Paid with', value: t.order ? `Order ${t.order.code}` : `Commission #${t.commission!.number}` },
        { label: 'Signed by', value: 'Both sides, on their own devices' },
        { label: 'Fingerprint of the original', value: grouped(fileHash) },
        ...(record ? [{ label: 'Fingerprint of this transfer', value: grouped(linkOf(record)) }] : []),
      ],
      status: t.status === 'RETURNED' ? 'Refunded: the ownership went back.' : 'Transferred. The copyright stays with the artist unless they agreed otherwise.',
    };
  }

  private own(user: Person, number: string, at: Date, cents: number, refund: number, line: { text: string; note: string }, ref: string | null): Facts {
    return {
      title: 'Payment receipt',
      number,
      at,
      people: [party('Paid by', user), TULIO],
      lines: [{ ...line, amount: formatMoney(cents) }],
      totals: [{ label: 'Total paid', amount: formatMoney(cents), strong: true }, ...extra('Refunded', refund)],
      facts: this.paymentFacts(ref),
      status: refund >= cents ? 'Refunded.' : 'Paid.',
    };
  }

  private paymentFacts = (ref: string | null) => (ref ? [{ label: 'Payment', value: ref }] : []);

  /** Both sides, and staff who look after it. */
  private allowed(user: AuthUser, one: string | null, other: string | null, staff: 'orders' | 'commissions') {
    return user.id === one || user.id === other || can(user, staff);
  }
}
