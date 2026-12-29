import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { AuthUser } from '../common/interfaces/auth-user.interface';
import { PrismaService } from '../database/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';
import { StorageService } from '../storage/storage.service';
import type { AcceptDto, OfferDto } from './dto/ownership.dto';
import { recordSelect, toRecord } from './history';
import { MemberKeysService } from './member-keys.service';
import { lockSale, markArrived, markHandedOver, NOT_PAID, saleInclude, saleOf, type SaleRef } from './sale';
import { isSigned, linkOf, sha256, unb64 } from './signed';

type Tx = Prisma.TransactionClient;
const include = {
  ...saleInclude,
  from: { select: { id: true, username: true, displayName: true } },
  to: { select: { id: true, username: true, displayName: true, avatarUrl: true } },
  toKey: { select: { retiredAt: true } },
} satisfies Prisma.OwnershipTransferInclude;
type Row = Prisma.OwnershipTransferGetPayload<{ include: typeof include }>;

/**
 * Hands a locked original from the seller to the buyer. Tulio decides whether it may happen (paid, no open case, the
 * right people); only their devices can do it. See crypto/PROTOCOL.md, "A new owner".
 */
@Injectable()
export class TransfersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly realtime: RealtimeService,
    private readonly keys: MemberKeysService,
  ) {}

  // ───────────── Called by the shop ─────────────

  /** Paid: the seller can now hand it over, and nobody else can buy it. */
  async open(tx: Tx, order: { id: string; buyerId: string; sellerId: string }, artworkId: string) {
    const original = await tx.original.findUnique({ where: { artworkId }, select: { id: true, ownerId: true } });
    if (!original || original.ownerId !== order.sellerId) throw new ConflictException('Sorry, this artwork has just found another owner');
    try {
      await tx.ownershipTransfer.create({ data: { originalId: original.id, orderId: order.id, fromId: order.sellerId, toId: order.buyerId } });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') throw new ConflictException('Sorry, someone else has just bought this artwork');
      throw err;
    }
    await tx.ownershipRequest.updateMany({ where: { artworkId, buyerId: order.buyerId, status: { in: ['OPEN', 'PRICED'] } }, data: { status: 'PAID', orderId: order.id } });
  }

  /** The artist locked the finished piece of a paid commission. Calling it again changes nothing. */
  async openForCommission(tx: Tx, c: { id: string; buyerId: string | null; artistId: string | null }) {
    const original = await tx.original.findUnique({ where: { commissionId: c.id }, select: { id: true } });
    if (!original) throw new BadRequestException('Lock the original of the finished piece first. If you don’t see how, update the Tulio app or use the website.');
    await tx.ownershipTransfer.upsert({ where: { commissionId: c.id }, update: {}, create: { originalId: original.id, commissionId: c.id, fromId: c.artistId, toId: c.buyerId } });
  }

  /** The payment was released: nothing is put back any more, so the seller's old lock goes. */
  async settle(tx: Tx, sale: SaleRef) {
    await tx.ownershipTransfer.updateMany({ where: sale, data: { oldLock: null, oldProofHash: null, oldSealed: null, oldKeyId: null } });
  }

  /** The buyer got their money back, so the seller owns it again. Returns whether there was something to undo. */
  async undo(tx: Tx, sale: SaleRef): Promise<boolean> {
    const [orderId, commissionId] = 'orderId' in sale ? [sale.orderId, null] : [null, sale.commissionId];
    await tx.$queryRaw`SELECT id FROM ownership_transfers WHERE order_id = ${orderId}::uuid OR commission_id = ${commissionId}::uuid FOR UPDATE`;
    const t = await tx.ownershipTransfer.findFirst({ where: sale });
    if (!t || t.status === 'CANCELLED' || t.status === 'RETURNED') return false;
    if (orderId) {
      // A price named for this buyer was for this sale only.
      await tx.ownershipRequest.updateMany({ where: { orderId }, data: { status: 'WITHDRAWN' } });
      await tx.listing.updateMany({ where: { orderItems: { some: { orderId } }, reservedForId: { not: null } }, data: { reservedForId: null } });
    }
    if (t.status !== 'ACCEPTED') {
      await tx.ownershipTransfer.update({ where: { id: t.id }, data: { status: 'CANCELLED', sealed: null } });
      return true;
    }
    if (!t.oldLock || !t.oldProofHash || !t.fromId || !t.toId) throw new ConflictException('This sale is final, so its ownership can’t go back');
    const last = await this.last(tx, t.originalId);
    const number = last.number + 1;
    await tx.original.update({ where: { id: t.originalId }, data: { ownerId: t.fromId, lock: t.oldLock, proofHash: t.oldProofHash } });
    await tx.originalViewer.deleteMany({ where: { originalId: t.originalId } });
    await tx.keyEnvelope.deleteMany({ where: { originalId: t.originalId } });
    if (t.oldSealed && t.oldKeyId) await tx.keyEnvelope.create({ data: { originalId: t.originalId, userId: t.fromId, keyId: t.oldKeyId, sealed: t.oldSealed } });
    await tx.ownershipRecord.create({
      data: {
        originalId: t.originalId, number, event: 'RETURNED', fromId: t.toId, toId: t.fromId,
        statement: ['tulio/1/return', t.originalId, number, linkOf(last), t.toId, t.fromId, orderId ?? commissionId].join('\n'),
      },
    });
    await tx.ownershipTransfer.update({ where: { id: t.id }, data: { status: 'RETURNED', sealed: null, oldLock: null, oldProofHash: null, oldSealed: null, oldKeyId: null } });
    return true;
  }

  // ───────────── The two sides ─────────────

  /** The seller names who gets it. Only the buyer who paid is accepted. */
  async toUsername(user: AuthUser, originalId: string, username: string) {
    const original = await this.prisma.original.findUnique({ where: { id: originalId }, select: { ownerId: true } });
    if (!original || original.ownerId !== user.id) throw new NotFoundException('You don’t own this original');
    const t = await this.prisma.ownershipTransfer.findFirst({
      where: { originalId, status: { in: ['WAITING', 'OFFERED'] }, to: { username: username.trim().replace(/^@/, '').toLowerCase() } },
      select: { id: true },
    });
    if (!t) throw new BadRequestException(NOT_PAID);
    return this.get(user, t.id);
  }

  async get(user: AuthUser, id: string) {
    const t = await this.prisma.ownershipTransfer.findUnique({ where: { id }, include });
    if (!t || (t.fromId !== user.id && t.toId !== user.id)) throw new NotFoundException('Transfer not found');
    const buyer = t.toId === user.id;
    const [records, key, signer] = await Promise.all([
      this.prisma.ownershipRecord.findMany({ where: { originalId: t.originalId }, orderBy: { number: 'asc' }, select: recordSelect }),
      t.toId ? this.keys.active(t.toId) : null,
      t.signerKeyId ? this.prisma.memberKey.findUnique({ where: { id: t.signerKeyId }, select: { publicEd: true } }) : null,
    ]);
    const { artwork: _artwork, ...original } = t.original;
    const sale = saleOf(t);
    return {
      id: t.id,
      status: t.status,
      originalId: original.id,
      artwork: sale.work,
      order: { id: sale.id, number: sale.number, code: sale.code },
      from: t.from,
      to: t.to,
      /** Where the seller seals it to. Null until the buyer has account keys. */
      toKeys: key && { publicX: key.publicX, publicEd: key.publicEd },
      sendAgain: this.sendAgain(t),
      problem: sale.problem,
      fileHash: original.fileHash,
      size: original.size,
      records: records.map(toRecord),
      // Only the buyer can open it, so only the buyer gets it.
      offer: buyer && t.status === 'OFFERED' ? { about: original.about, sealed: t.sealed!, statement: t.statement!, signature: t.signature!, signerEd: signer?.publicEd ?? null } : null,
    };
  }

  /** The seller's device sealed the file key for the buyer. */
  async offer(user: AuthUser, id: string, dto: OfferDto) {
    const t = await this.prisma.ownershipTransfer.findUnique({ where: { id }, include });
    if (!t || t.fromId !== user.id || !t.toId) throw new NotFoundException('Transfer not found');
    const again = this.sendAgain(t);
    if (t.status !== 'WAITING' && !again) throw new ConflictException('This was already handed over');
    if (t.original.ownerId !== user.id) throw new ForbiddenException('You don’t own this original');
    const sale = saleOf(t);
    if (sale.problem) throw new ConflictException(sale.problem);
    const [mine, theirs] = await Promise.all([this.keys.active(user.id), this.keys.active(t.toId)]);
    if (!mine) throw new BadRequestException('Set up your account keys first');
    if (!theirs) throw new ConflictException('The buyer hasn’t set up their account keys yet. We asked them to.');
    if (theirs.publicX !== dto.toX) throw new ConflictException('The buyer has new account keys. Reload and try again.');

    await this.prisma.$transaction(async (tx) => {
      const last = await this.last(tx, t.originalId);
      const statement = ['tulio/1/transfer', t.originalId, last.number + 1, linkOf(last), user.id, t.toId, dto.toX, sale.id, t.original.fileHash, sha256(unb64(dto.sealed))].map(String);
      if (!isSigned(mine.publicEd, statement, dto.signature)) throw new BadRequestException('This was not signed with your account keys');
      const now = new Date();
      const { count } = await tx.ownershipTransfer.updateMany({
        where: { id, status: t.status, updatedAt: t.updatedAt },
        data: { status: 'OFFERED', sealed: dto.sealed, toKeyId: theirs.id, signerKeyId: mine.id, statement: statement.join('\n'), signature: dto.signature, offeredAt: now },
      });
      if (!count) throw new ConflictException('This changed a moment ago. Reload and try again.');
      await markHandedOver(tx, sale.ref, now);
    });
    await this.realtime.notify(t.toId, { text: `${user.displayName} handed over “${sale.work.title}”. Open it and accept to become its owner.`, link: sale.buyerLink, topic: 'ownership' }, user.id);
    this.changed(t);
    return this.get(user, id);
  }

  /** The locked file, for a buyer it was handed to. */
  async file(user: AuthUser, id: string): Promise<Buffer> {
    const t = await this.prisma.ownershipTransfer.findUnique({ where: { id }, include });
    if (!t || t.toId !== user.id) throw new NotFoundException('Transfer not found');
    if (t.status !== 'OFFERED') throw new ConflictException('There is nothing to accept here');
    const { problem } = saleOf(t);
    if (problem) throw new ConflictException(problem);
    return this.storage.read(t.original.path);
  }

  /** The buyer's device checked the file and locked its key anew. From here on the seller's key opens nothing. */
  async accept(user: AuthUser, id: string, dto: AcceptDto) {
    const t = await this.prisma.ownershipTransfer.findUnique({ where: { id }, include });
    if (!t || t.toId !== user.id || !t.fromId) throw new NotFoundException('Transfer not found');
    if (t.status !== 'OFFERED') throw new ConflictException(t.status === 'ACCEPTED' ? 'You already own it' : 'There is nothing to accept here');
    const key = await this.keys.active(user.id);
    if (!key || key.id !== t.toKeyId) throw new ConflictException('Your account keys are new, so the seller has to hand it over again. We told them.');
    if (dto.proofHash === t.original.proofHash) throw new BadRequestException('The new owner needs a new key');
    const sale = saleOf(t);

    await this.prisma.$transaction(async (tx) => {
      // The sale first, as releases and cases do: none of them can happen in between.
      const { released, problem } = await lockSale(tx, sale.ref);
      if (problem) throw new ConflictException(problem);
      if (!(await tx.ownershipTransfer.count({ where: { id, status: 'OFFERED', signature: t.signature } }))) throw new ConflictException('This changed a moment ago. Reload and try again.');
      const last = await this.last(tx, t.originalId);
      const transfer = { statement: t.statement!, signature: t.signature! };
      const statement = ['tulio/1/accept', t.originalId, String(last.number + 1), linkOf(transfer), user.id, dto.proofHash];
      if (!isSigned(key.publicEd, statement, dto.signature)) throw new BadRequestException('This was not signed with your account keys');
      const old = await tx.keyEnvelope.findUnique({ where: { originalId_userId: { originalId: t.originalId, userId: t.fromId! } } });
      const now = new Date();
      const claimed = await tx.ownershipTransfer.updateMany({
        // Exactly the offer this device opened.
        where: { id, status: 'OFFERED', signature: t.signature },
        data: {
          status: 'ACCEPTED', acceptedAt: now,
          ...(released ? {} : { oldLock: t.original.lock, oldProofHash: t.original.proofHash, oldSealed: old?.sealed, oldKeyId: old?.keyId }),
        },
      });
      const moved = await tx.original.updateMany({ where: { id: t.originalId, ownerId: t.fromId!, proofHash: t.original.proofHash }, data: { ownerId: user.id, lock: dto.lock, proofHash: dto.proofHash } });
      if (!claimed.count || !moved.count) throw new ConflictException('This changed a moment ago. Reload and try again.');
      await tx.keyEnvelope.deleteMany({ where: { originalId: t.originalId } });
      await tx.keyEnvelope.create({ data: { originalId: t.originalId, userId: user.id, keyId: key.id, sealed: dto.envelope } });
      await tx.originalViewer.deleteMany({ where: { originalId: t.originalId } });
      await tx.ownershipRecord.create({
        data: {
          originalId: t.originalId, number: last.number + 1, event: 'TRANSFERRED', fromId: t.fromId, toId: user.id, signerKeyId: t.signerKeyId, ...transfer,
          acceptKeyId: key.id, acceptStatement: statement.join('\n'), acceptSignature: dto.signature,
        },
      });
      await markArrived(tx, sale.ref, now);
    });
    await this.realtime.notify(t.fromId, { text: `${user.displayName} accepted “${sale.work.title}” and owns it now. Your payment follows when they confirm it.`, link: sale.sellerLink, topic: 'ownership' }, user.id);
    this.changed(t);
    return this.get(user, id);
  }

  /** The buyer made account keys: sellers who wait for them can go on. */
  async keysReady(user: AuthUser) {
    const waiting = await this.prisma.ownershipTransfer.findMany({ where: { toId: user.id, status: { in: ['WAITING', 'OFFERED'] } }, include });
    for (const t of waiting) {
      const { work, sellerLink } = saleOf(t);
      if (t.fromId) await this.realtime.notify(t.fromId, { text: `${user.displayName} is ready to receive “${work.title}”. Hand it over now.`, link: sellerLink, topic: 'ownership' }, user.id);
      this.changed(t);
    }
  }

  // ───────────── Helpers ─────────────

  /** Handed over to keys the buyer has replaced since. */
  private sendAgain = (t: Pick<Row, 'status' | 'toKey'>) => t.status === 'OFFERED' && (!t.toKey || t.toKey.retiredAt !== null);

  private last(tx: Tx, originalId: string) {
    return tx.ownershipRecord.findFirstOrThrow({ where: { originalId }, orderBy: { number: 'desc' }, select: { number: true, statement: true, signature: true } });
  }

  private changed(t: { fromId: string | null; toId: string | null }) {
    for (const topic of ['ownership', 'orders', 'commissions'] as const) this.realtime.usersChanged([t.fromId, t.toId], topic);
    this.realtime.staffChanged('orders');
  }
}
