import type { CommissionStatus, OrderStatus, Prisma } from '@prisma/client';

type Tx = Prisma.TransactionClient;

/** What a transfer was paid with: an order of the shop, or a commission. */
export type SaleRef = { orderId: string } | { commissionId: string };

export const NOT_PAID = 'Ownership can only go to someone who has paid for this artwork on Tulio.';
const CASE_OPEN = 'A case is open for this. Ownership waits until it is decided.';
/** Paid for, and not given back. */
const PAID_FOR: (OrderStatus | CommissionStatus)[] = ['PAID', 'SHIPPED', 'DELIVERED', 'COMPLETED', 'FINAL_PREVIEW'];

const openCases = { where: { status: 'OPEN' as const }, select: { id: true } };
export const saleInclude = {
  order: { select: { id: true, number: true, code: true, status: true, disputes: openCases } },
  commission: { select: { id: true, number: true, title: true, status: true, disputes: openCases } },
  original: { include: { artwork: { select: { id: true, slug: true, title: true } } } },
} satisfies Prisma.OwnershipTransferInclude;
type Row = Prisma.OwnershipTransferGetPayload<{ include: typeof saleInclude }>;

/** Why it can't change hands right now, in Tulio's eyes. */
const problemWith = (status: OrderStatus | CommissionStatus, cases: number): string | null => {
  if (cases || status === 'DISPUTED') return CASE_OPEN;
  return PAID_FOR.includes(status) ? null : NOT_PAID;
};

/** The two kinds of sale, looking the same. A commission is its own artwork and its own order: that is also what gets signed. */
export function saleOf(t: Row) {
  if (t.commission) {
    const { id, number, title, status, disputes } = t.commission;
    return { ref: { commissionId: id }, id, number, code: `#${number}`, work: { id, slug: null, title }, sellerLink: `/commissions/${id}`, buyerLink: `/commissions/${id}`, problem: problemWith(status, disputes.length) };
  }
  const { id, number, code, status, disputes } = t.order!;
  return { ref: { orderId: id }, id, number, code, work: t.original.artwork!, sellerLink: `/studio/orders/${id}`, buyerLink: `/orders/${id}`, problem: problemWith(status, disputes.length) };
}

/** Holds the sale still, as releases and cases do, and looks at it once more. */
export async function lockSale(tx: Tx, ref: SaleRef): Promise<{ released: boolean; problem: string | null }> {
  const [row] =
    'orderId' in ref
      ? await tx.$queryRaw<{ status: OrderStatus }[]>`SELECT status FROM orders WHERE id = ${ref.orderId}::uuid FOR UPDATE`
      : await tx.$queryRaw<{ status: CommissionStatus }[]>`SELECT status FROM commissions WHERE id = ${ref.commissionId}::uuid FOR UPDATE`;
  return { released: row.status === 'COMPLETED', problem: problemWith(row.status, await tx.dispute.count({ where: { ...ref, status: 'OPEN' } })) };
}

/** The seller's half is done. */
export const markHandedOver = async (tx: Tx, ref: SaleRef, now: Date) =>
  void ('orderId' in ref
    ? await tx.order.updateMany({ where: { id: ref.orderId, status: 'PAID' }, data: { status: 'SHIPPED', shippedAt: now } })
    : await tx.commission.updateMany({ where: { id: ref.commissionId, shippedAt: null }, data: { shippedAt: now } }));

/** The buyer has it: their days to look at it begin. */
export const markArrived = async (tx: Tx, ref: SaleRef, now: Date) =>
  void ('orderId' in ref
    ? await tx.order.updateMany({ where: { id: ref.orderId, status: { in: ['PAID', 'SHIPPED', 'DELIVERED'] } }, data: { status: 'DELIVERED', deliveredAt: now } })
    : await tx.commission.updateMany({ where: { id: ref.commissionId, status: 'FINAL_PREVIEW' }, data: { previewDeliveredAt: now } }));

/** What an order or a commission shows of its transfer. */
export const transferLinkSelect = {
  id: true, status: true, originalId: true, offeredAt: true, acceptedAt: true,
  toKey: { select: { retiredAt: true } },
  to: { select: { keys: { where: { retiredAt: null }, select: { id: true } } } },
  original: { select: { artworkId: true, commissionId: true } },
} satisfies Prisma.OwnershipTransferSelect;

export const transferLink = (t: Prisma.OwnershipTransferGetPayload<{ select: typeof transferLinkSelect }>) => ({
  id: t.id,
  status: t.status,
  /** Of a commission: the commission's own id, which the API takes in the same places. */
  artworkId: (t.original.artworkId ?? t.original.commissionId)!,
  originalId: t.originalId,
  offeredAt: t.offeredAt,
  acceptedAt: t.acceptedAt,
  buyerHasKeys: !!t.to?.keys.length,
  /** Handed over to account keys the buyer has replaced since. */
  sendAgain: t.status === 'OFFERED' && t.toKey?.retiredAt !== null,
});

/** An original by the id of its artwork, or of the commission it was made for. */
export const ofWork = (id: string) => ({ OR: [{ artworkId: id }, { commissionId: id }] });
