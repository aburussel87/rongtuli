import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Commission, CommissionAssetKind, CommissionStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { ConversationsService } from '../conversations/conversations.service';
import { PaymentsService } from '../payments/payments.service';
import { PayoutsService } from '../payouts/payouts.service';
import { RealtimeService } from '../realtime/realtime.service';
import { SettingsService } from '../settings/settings.service';
import { StorageService } from '../storage/storage.service';
import { assertImage, EXT_FOR, MIME_FOR, processPublicImage } from '../storage/image.util';
import { ACTIVE_COMMISSION } from '../profiles/profiles.service';
import { PUBLIC_MEMBER, can, type AuthUser } from '../common/interfaces/auth-user.interface';
import { formatUsd, percentOf } from '../common/utils/money';
import { paginate, skipTake } from '../common/utils/pagination';
import { plainText } from '../common/utils/sanitize';
import type {
  ChangesDto,
  CommissionsQueryDto,
  CreateCommissionDto,
  QuoteCommissionDto,
} from './dto/commission.dto';

const DAY = 86_400_000;
export const BALANCE_DUE_DAYS = 14;
export const REPLY_DAYS = 3;
const LATE_GRACE_DAYS = 14;
const HANDLING_FEE_PERCENT = 10;
const MAX_REFERENCES = 5;

const STAGES = [
  'Requested',
  'Quote accepted',
  'Deposit paid (50%)',
  'Sketch review',
  'Colour pass',
  'Final preview',
  'Final 50% paid',
] as const;

const STAGE_INDEX: Partial<Record<CommissionStatus, number>> = {
  REQUESTED: 1,
  QUOTED: 1,
  ACCEPTED: 2,
  IN_PROGRESS: 3,
  SKETCH_REVIEW: 3,
  COLOUR_PASS: 4,
  FINAL_PREVIEW: 5,
  DISPUTED: 5,
  COMPLETED: 7,
};

const person = { select: { id: true, username: true, displayName: true, avatarUrl: true, location: true } } as const;

const detailInclude = {
  buyer: person,
  artist: person,
  assets: { orderBy: { createdAt: 'asc' as const }, select: { id: true, kind: true, width: true, height: true, createdAt: true } },
  conversation: { select: { id: true } },
  reviews: { select: { id: true, rating: true, body: true } },
  disputes: { orderBy: { createdAt: 'desc' as const }, select: { id: true, status: true, createdAt: true } },
} satisfies Prisma.CommissionInclude;

type CommissionRow = Prisma.CommissionGetPayload<{ include: typeof detailInclude }>;

@Injectable()
export class CommissionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly conversations: ConversationsService,
    private readonly payments: PaymentsService,
    private readonly payouts: PayoutsService,
    private readonly realtime: RealtimeService,
    private readonly settings: SettingsService,
    private readonly storage: StorageService,
  ) {}

  // ───────────── Reads ─────────────

  /** Everything the "Commission <artist>" page needs before a request is sent. */
  async requestInfo(username: string) {
    const artist = await this.prisma.user.findFirst({
      where: { username: username.toLowerCase(), ...PUBLIC_MEMBER },
      select: {
        id: true,
        username: true,
        displayName: true,
        avatarUrl: true,
        commissionsOpen: true,
        commissionSlots: true,
        commissionReplyDays: true,
        commissionPackages: {
          where: { isActive: true },
          orderBy: [{ position: 'asc' }, { priceCents: 'asc' }],
          select: { id: true, name: true, description: true, priceCents: true, turnaroundDays: true },
        },
      },
    });
    if (!artist) throw new NotFoundException('Artist not found');
    const active = await this.prisma.commission.count({ where: { artistId: artist.id, status: ACTIVE_COMMISSION } });
    const { commissionPackages, ...rest } = artist;
    const { commissionFeePercent } = await this.settings.get();
    return {
      ...rest,
      packages: commissionPackages,
      slotsLeft: Math.max(0, artist.commissionSlots - active),
      depositPercent: 50,
      changeRoundsIncluded: 2,
      platformFeePaidBy: 'artist',
      commissionFeePercent,
    };
  }

  async list(user: AuthUser, q: CommissionsQueryDto) {
    const groups: Record<string, CommissionStatus[]> = {
      requests: ['REQUESTED', 'QUOTED'],
      active: ['ACCEPTED', 'IN_PROGRESS', 'SKETCH_REVIEW', 'COLOUR_PASS', 'FINAL_PREVIEW', 'DISPUTED'],
      done: ['COMPLETED', 'DECLINED', 'CANCELLED'],
    };
    const where: Prisma.CommissionWhereInput = {
      ...(q.role === 'artist' ? { artistId: user.id } : { buyerId: user.id }),
      ...(q.group ? { status: { in: groups[q.group] } } : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.commission.findMany({
        where,
        orderBy: { updatedAt: 'desc' },
        ...skipTake(q.page, q.limit),
        include: { buyer: person, artist: person },
      }),
      this.prisma.commission.count({ where }),
    ]);
    return paginate(
      rows.map((c) => ({
        id: c.id,
        number: c.number,
        title: c.title,
        packageName: c.packageName,
        status: c.status,
        intendedUse: c.intendedUse,
        startingPriceCents: c.startingPriceCents,
        quoteCents: c.quoteCents,
        budgetCents: c.budgetCents,
        dueDate: c.dueDate,
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
        buyer: c.buyer,
        artist: c.artist,
      })),
      total,
      q.page,
      q.limit,
    );
  }

  async adminList(q: CommissionsQueryDto & { status?: CommissionStatus }) {
    const where: Prisma.CommissionWhereInput = q.status ? { status: q.status } : {};
    const [rows, total] = await Promise.all([
      this.prisma.commission.findMany({ where, orderBy: { updatedAt: 'desc' }, ...skipTake(q.page, q.limit), include: { buyer: person, artist: person } }),
      this.prisma.commission.count({ where }),
    ]);
    return paginate(rows, total, q.page, q.limit);
  }

  async get(user: AuthUser, id: string) {
    const c = await this.prisma.commission.findUnique({ where: { id }, include: detailInclude });
    if (!c || (c.buyerId !== user.id && c.artistId !== user.id && !can(user, 'commissions'))) {
      throw new NotFoundException('Commission not found');
    }
    return this.toDto(c, user);
  }

  private toDto(c: CommissionRow, viewer: AuthUser) {
    const role = viewer.id === c.buyerId ? 'buyer' : viewer.id === c.artistId ? 'artist' : 'staff';
    const current = STAGE_INDEX[c.status];
    const stages = STAGES.map((label, i) => ({
      label,
      state:
        c.status === 'CANCELLED' || c.status === 'DECLINED'
          ? 'stopped'
          : current === undefined
            ? 'upcoming'
            : i < current
              ? 'done'
              : i === current
                ? 'current'
                : 'upcoming',
    }));
    const balanceDueAt = c.previewDeliveredAt ? new Date(c.previewDeliveredAt.getTime() + BALANCE_DUE_DAYS * DAY) : null;
    const isBuyer = role === 'buyer';
    const isArtist = role === 'artist';
    const lateEnough = !!c.dueDate && Date.now() > c.dueDate.getTime() + LATE_GRACE_DAYS * DAY;

    return {
      id: c.id,
      number: c.number,
      title: c.title,
      packageName: c.packageName,
      brief: c.brief,
      intendedUse: c.intendedUse,
      neededBy: c.neededBy,
      budgetCents: c.budgetCents,
      startingPriceCents: c.startingPriceCents,
      quoteCents: c.quoteCents,
      quoteNote: c.quoteNote,
      depositCents: c.depositCents,
      balanceCents: c.balanceCents,
      refundCents: c.refundCents,
      dueDate: c.dueDate,
      status: c.status,
      declineReason: c.declineReason,
      cancelReason: c.cancelReason,
      changeRoundsIncluded: c.changeRoundsIncluded,
      changeRoundsUsed: c.changeRoundsUsed,
      timestamps: {
        createdAt: c.createdAt,
        quotedAt: c.quotedAt,
        acceptedAt: c.acceptedAt,
        depositPaidAt: c.depositPaidAt,
        sketchDeliveredAt: c.sketchDeliveredAt,
        previewDeliveredAt: c.previewDeliveredAt,
        balancePaidAt: c.balancePaidAt,
        cancelledAt: c.cancelledAt,
      },
      balanceDueAt,
      buyer: c.buyer,
      artist: c.artist,
      role,
      stages,
      // Private files are served through /commissions/:id/assets/:assetId after an access check.
      assets: c.assets
        .filter((a) => a.kind !== 'FINAL' || isArtist || c.status === 'COMPLETED' || role === 'staff')
        .map((a) => ({ ...a, url: `/api/commissions/${c.id}/assets/${a.id}` })),
      conversationId: c.conversation?.id ?? null,
      review: c.reviews[0] ?? null,
      disputes: c.disputes,
      actions: {
        quote: isArtist && (c.status === 'REQUESTED' || c.status === 'QUOTED'),
        decline: isArtist && (c.status === 'REQUESTED' || c.status === 'QUOTED'),
        accept: isBuyer && c.status === 'QUOTED',
        uploadReferences: isBuyer && ['REQUESTED', 'QUOTED'].includes(c.status),
        uploadSketch: isArtist && ['IN_PROGRESS', 'SKETCH_REVIEW'].includes(c.status),
        reviewSketch: isBuyer && c.status === 'SKETCH_REVIEW',
        requestChanges: isBuyer && c.status === 'SKETCH_REVIEW' && c.changeRoundsUsed < c.changeRoundsIncluded,
        uploadPreview: isArtist && ['COLOUR_PASS', 'FINAL_PREVIEW'].includes(c.status),
        payBalance: isBuyer && c.status === 'FINAL_PREVIEW',
        cancel: (isBuyer || isArtist) && !['COMPLETED', 'DECLINED', 'CANCELLED', 'DISPUTED'].includes(c.status),
        review: isBuyer && c.status === 'COMPLETED' && c.reviews.length === 0,
        dispute:
          (isBuyer || isArtist) &&
          ['FINAL_PREVIEW', 'COMPLETED'].includes(c.status) &&
          !c.disputes.some((d) => d.status === 'OPEN') &&
          Date.now() - (c.previewDeliveredAt?.getTime() ?? 0) < 30 * DAY,
      },
      cancelOutcome: this.cancelOutcome(c, role, lateEnough),
    };
  }

  /** What cancelling now would mean for the viewer, shown before they confirm (cancellation table). */
  private cancelOutcome(c: Commission, role: string, artistLate: boolean): string | null {
    if (!['buyer', 'artist'].includes(role)) return null;
    if (!c.depositPaidAt) return 'Nothing has been charged, so nothing is owed.';
    if (role === 'artist') return `The buyer's ${formatUsd(c.depositCents ?? 0)} deposit is refunded in full.`;
    if (artistLate) return `The artist is more than ${LATE_GRACE_DAYS} days late, so your deposit is refunded in full.`;
    if (!c.sketchDeliveredAt) {
      const refund = (c.depositCents ?? 0) - percentOf(c.depositCents ?? 0, HANDLING_FEE_PERCENT);
      return `Your deposit is refunded minus a ${HANDLING_FEE_PERCENT}% handling fee (${formatUsd(refund)} back).`;
    }
    return 'The sketch has been delivered, so the deposit is not refunded. No final payment is due.';
  }

  // ───────────── Buyer: request ─────────────

  async create(user: AuthUser, dto: CreateCommissionDto) {
    if (!user.adultConfirmed) throw new ForbiddenException('Confirm you are 18 or older to commission an artist');
    const info = await this.requestInfo(dto.artistUsername);
    if (info.id === user.id) throw new BadRequestException("You can't commission yourself");
    if (!info.commissionsOpen) throw new ConflictException(`${info.displayName} isn't taking commissions right now`);
    if (info.slotsLeft <= 0) throw new ConflictException(`${info.displayName}'s commission slots are full`);
    const pkg = info.packages.find((p) => p.id === dto.packageId);
    if (!pkg) throw new BadRequestException('Choose one of the artist’s packages');
    if (dto.neededBy && new Date(dto.neededBy).getTime() < Date.now()) {
      throw new BadRequestException('“Needed by” must be a future date');
    }

    const commission = await this.prisma.$transaction(async (tx) => {
      const c = await tx.commission.create({
        data: {
          buyerId: user.id,
          artistId: info.id,
          packageId: pkg.id,
          packageName: pkg.name,
          title: dto.subject ? `${pkg.name}: ${dto.subject}` : pkg.name,
          brief: plainText(dto.brief),
          intendedUse: dto.intendedUse,
          neededBy: dto.neededBy ? new Date(dto.neededBy) : null,
          budgetCents: dto.budgetCents,
          startingPriceCents: pkg.priceCents,
        },
      });
      await this.conversations.createForCommission(c.id, [user.id, info.id], tx);
      await this.conversations.systemMessage(c.id, `${user.displayName} sent a commission request for “${pkg.name}”.`, tx);
      return c;
    });

    await this.realtime.notify(
      info.id,
      {
        text: `New commission request from ${user.displayName}: ${commission.title}`,
        link: `/commissions/${commission.id}`,
        topic: 'commissions',
      },
      user.id,
    );
    this.realtime.usersChanged([info.id], 'commissions');
    return this.get(user, commission.id);
  }

  async addReferences(user: AuthUser, id: string, files: Express.Multer.File[]) {
    const c = await this.load(id);
    this.requireRole(user, c, 'buyer');
    if (!['REQUESTED', 'QUOTED'].includes(c.status)) throw new ConflictException('References can only be added before work starts');
    if (!files?.length) throw new BadRequestException('Choose at least one image');
    const existing = await this.prisma.commissionAsset.count({ where: { commissionId: id, kind: 'REFERENCE' } });
    if (existing + files.length > MAX_REFERENCES) throw new BadRequestException(`Up to ${MAX_REFERENCES} reference images`);
    for (const file of files) await this.storeAsset(id, 'REFERENCE', file, { maxSize: 1600 });
    return this.get(user, id);
  }

  // ───────────── Artist: quote / decline ─────────────

  async quote(user: AuthUser, id: string, dto: QuoteCommissionDto) {
    const c = await this.load(id);
    this.requireRole(user, c, 'artist');
    this.requireStatus(c, ['REQUESTED', 'QUOTED']);
    const due = new Date(dto.dueDate);
    if (due.getTime() < Date.now() + DAY) throw new BadRequestException('The due date must be at least a day away');
    const deposit = Math.round(dto.quoteCents / 2);
    await this.prisma.$transaction(async (tx) => {
      await tx.commission.update({
        where: { id },
        data: {
          status: 'QUOTED',
          quoteCents: dto.quoteCents,
          quoteNote: dto.note ? plainText(dto.note) : null,
          dueDate: due,
          depositCents: deposit,
          balanceCents: dto.quoteCents - deposit,
          quotedAt: new Date(),
        },
      });
      await this.conversations.systemMessage(
        id,
        `${user.displayName} sent a quote: ${formatUsd(dto.quoteCents)}, due ${due.toISOString().slice(0, 10)}.${dto.note ? ` “${plainText(dto.note)}”` : ''}`,
        tx,
      );
    });
    await this.notifyOther(user, c, `${user.displayName} sent a quote for ${c.title}: ${formatUsd(dto.quoteCents)}`);
    return this.get(user, id);
  }

  async decline(user: AuthUser, id: string, reason?: string) {
    const c = await this.load(id);
    this.requireRole(user, c, 'artist');
    this.requireStatus(c, ['REQUESTED', 'QUOTED']);
    await this.prisma.$transaction(async (tx) => {
      await tx.commission.update({ where: { id }, data: { status: 'DECLINED', declineReason: reason ?? null } });
      await this.conversations.systemMessage(id, `${user.displayName} declined the request.${reason ? ` “${reason}”` : ''}`, tx);
    });
    await this.notifyOther(user, c, `${user.displayName} declined your commission request (${c.title})`);
    return this.get(user, id);
  }

  // ───────────── Buyer: accept & pay deposit ─────────────

  async accept(user: AuthUser, id: string) {
    const c = await this.load(id);
    this.requireRole(user, c, 'buyer');
    this.requireStatus(c, ['QUOTED']);
    if (!user.adultConfirmed) throw new ForbiddenException('Confirm you are 18 or older to commission an artist');
    if (c.artistId) {
      const artist = await this.prisma.user.findUnique({ where: { id: c.artistId }, select: { commissionSlots: true } });
      const active = await this.prisma.commission.count({ where: { artistId: c.artistId, status: ACTIVE_COMMISSION } });
      if (artist && active >= artist.commissionSlots) {
        throw new ConflictException('The artist’s slots filled up. Message them to arrange a start date.');
      }
    }
    const payment = await this.payments.charge({
      amountCents: c.depositCents!,
      description: `Commission #${c.number} deposit`,
      buyerId: user.id,
    });
    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      // Conditional update guards against a double click paying twice.
      const res = await tx.commission.updateMany({
        where: { id, status: 'QUOTED' },
        data: { status: 'IN_PROGRESS', acceptedAt: now, depositPaidAt: now },
      });
      if (res.count !== 1) throw new ConflictException('This quote changed. Refresh and try again.');
      await this.conversations.systemMessage(
        id,
        `${user.displayName} accepted the quote and paid the ${formatUsd(c.depositCents!)} deposit (ref ${payment.ref.slice(0, 13)}…).`,
        tx,
      );
    }).catch(async (err) => {
      await this.payments.refund(payment.ref, c.depositCents!, 'deposit failed');
      throw err;
    });
    await this.notifyOther(user, c, `Deposit paid for ${c.title}. You can start the sketch.`);
    return this.get(user, id);
  }

  // ───────────── Artist: sketch ─────────────

  async uploadSketch(user: AuthUser, id: string, file: Express.Multer.File) {
    const c = await this.load(id);
    this.requireRole(user, c, 'artist');
    this.requireStatus(c, ['IN_PROGRESS', 'SKETCH_REVIEW']);
    await this.storeAsset(id, 'SKETCH', file, { maxSize: 2000 });
    const first = !c.sketchDeliveredAt;
    const { commissionFeePercent } = await this.settings.get();
    await this.prisma.$transaction(async (tx) => {
      await tx.commission.update({
        where: { id },
        data: { status: 'SKETCH_REVIEW', sketchDeliveredAt: c.sketchDeliveredAt ?? new Date() },
      });
      // Policy: the artist's share of the deposit is paid when the sketch is delivered.
      if (first) await this.payouts.forCommission(c, c.depositCents ?? 0, commissionFeePercent, 'deposit', tx);
      await this.conversations.systemMessage(id, `${user.displayName} uploaded a sketch for review.`, tx);
    });
    await this.notifyOther(user, c, `Your sketch for ${c.title} is ready to review`);
    return this.get(user, id);
  }

  async approveSketch(user: AuthUser, id: string) {
    const c = await this.load(id);
    this.requireRole(user, c, 'buyer');
    this.requireStatus(c, ['SKETCH_REVIEW']);
    await this.prisma.$transaction(async (tx) => {
      await tx.commission.update({ where: { id }, data: { status: 'COLOUR_PASS' } });
      await this.conversations.systemMessage(id, `${user.displayName} approved the sketch. On to colour!`, tx);
    });
    await this.notifyOther(user, c, `${user.displayName} approved the sketch for ${c.title}`);
    return this.get(user, id);
  }

  async requestChanges(user: AuthUser, id: string, dto: ChangesDto) {
    const c = await this.load(id);
    this.requireRole(user, c, 'buyer');
    this.requireStatus(c, ['SKETCH_REVIEW']);
    if (c.changeRoundsUsed >= c.changeRoundsIncluded) {
      throw new BadRequestException(
        'Both included change rounds are used. Extra rounds are charged at the artist’s rate: agree them in messages first.',
      );
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.commission.update({
        where: { id },
        data: { status: 'IN_PROGRESS', changeRoundsUsed: { increment: 1 } },
      });
      await this.conversations.systemMessage(
        id,
        `${user.displayName} asked for changes (round ${c.changeRoundsUsed + 1} of ${c.changeRoundsIncluded}): “${plainText(dto.note)}”`,
        tx,
      );
    });
    await this.notifyOther(user, c, `${user.displayName} asked for changes to the sketch for ${c.title}`);
    return this.get(user, id);
  }

  // ───────────── Artist: final preview ─────────────

  async uploadPreview(user: AuthUser, id: string, file: Express.Multer.File) {
    const c = await this.load(id);
    this.requireRole(user, c, 'artist');
    this.requireStatus(c, ['COLOUR_PASS', 'FINAL_PREVIEW']);
    const kind = assertImage(file);
    // The untouched file is what the buyer pays the balance for; they see a watermarked preview until then.
    const final = await this.storage.upload('commissions/finals', EXT_FOR[kind], file.buffer, MIME_FOR[kind]);
    const oldFinals = await this.prisma.commissionAsset.findMany({ where: { commissionId: id, kind: { in: ['FINAL', 'PREVIEW'] } } });
    await this.prisma.commissionAsset.create({ data: { commissionId: id, kind: 'FINAL', path: final.path } });
    await this.storeAsset(id, 'PREVIEW', file, { maxSize: 1400, watermark: true });
    await this.prisma.commissionAsset.deleteMany({ where: { id: { in: oldFinals.map((a) => a.id) } } });
    await this.storage.remove(oldFinals.map((a) => a.path));

    await this.prisma.$transaction(async (tx) => {
      await tx.commission.update({ where: { id }, data: { status: 'FINAL_PREVIEW', previewDeliveredAt: new Date() } });
      await this.conversations.systemMessage(
        id,
        `${user.displayName} finished the piece! The remaining ${formatUsd(c.balanceCents ?? 0)} is due within ${BALANCE_DUE_DAYS} days; the full-resolution file is released once it's paid.`,
        tx,
      );
    });
    await this.notifyOther(user, c, `${c.title} is finished. Pay the balance to get the full-resolution file.`);
    return this.get(user, id);
  }

  async payBalance(user: AuthUser, id: string) {
    const c = await this.load(id);
    this.requireRole(user, c, 'buyer');
    this.requireStatus(c, ['FINAL_PREVIEW']);
    const payment = await this.payments.charge({
      amountCents: c.balanceCents!,
      description: `Commission #${c.number} balance`,
      buyerId: user.id,
    });
    const { commissionFeePercent } = await this.settings.get();
    await this.prisma.$transaction(async (tx) => {
      const res = await tx.commission.updateMany({
        where: { id, status: 'FINAL_PREVIEW' },
        data: { status: 'COMPLETED', balancePaidAt: new Date() },
      });
      if (res.count !== 1) throw new ConflictException('This commission changed. Refresh and try again.');
      await this.payouts.forCommission(c, c.balanceCents ?? 0, commissionFeePercent, 'balance', tx);
      await this.conversations.systemMessage(id, `${user.displayName} paid the balance. The full-resolution file is released.`, tx);
    }).catch(async (err) => {
      await this.payments.refund(payment.ref, c.balanceCents!, 'balance failed');
      throw err;
    });
    await this.notifyOther(user, c, `${user.displayName} paid the balance for ${c.title}. Nice work!`);
    return this.get(user, id);
  }

  // ───────────── Cancel ─────────────

  async cancel(user: AuthUser, id: string, reason?: string) {
    const c = await this.load(id);
    const role = this.requireRole(user, c, 'either');
    if (['COMPLETED', 'DECLINED', 'CANCELLED', 'DISPUTED'].includes(c.status)) {
      throw new ConflictException('This commission can no longer be cancelled');
    }
    let refund = 0;
    const deposit = c.depositCents ?? 0;
    if (c.depositPaidAt) {
      const artistLate = !!c.dueDate && Date.now() > c.dueDate.getTime() + LATE_GRACE_DAYS * DAY;
      if (role === 'artist' || artistLate) refund = deposit;
      else if (!c.sketchDeliveredAt) refund = deposit - percentOf(deposit, HANDLING_FEE_PERCENT);
      else refund = 0;
    }
    await this.payments.refund(null, refund, `commission #${c.number} cancelled by ${role}`);
    await this.prisma.$transaction(async (tx) => {
      await tx.commission.update({
        where: { id },
        data: { status: 'CANCELLED', cancelledAt: new Date(), cancelReason: reason ?? null, refundCents: refund },
      });
      // A full refund means the artist keeps nothing from the deposit.
      if (refund === deposit && deposit > 0) await this.payouts.cancel({ commissionId: id }, tx);
      await this.conversations.systemMessage(
        id,
        `${user.displayName} cancelled the commission.${reason ? ` “${reason}”` : ''}${c.depositPaidAt ? ` Refund to buyer: ${formatUsd(refund)}.` : ''}`,
        tx,
      );
    });
    await this.notifyOther(user, c, `${user.displayName} cancelled the commission ${c.title}`);
    return this.get(user, id);
  }

  // ───────────── Files ─────────────

  async asset(user: AuthUser, id: string, assetId: string) {
    const c = await this.load(id);
    const role = c.buyerId === user.id ? 'buyer' : c.artistId === user.id ? 'artist' : can(user, 'commissions') ? 'staff' : null;
    if (!role) throw new NotFoundException('File not found');
    const asset = await this.prisma.commissionAsset.findFirst({ where: { id: assetId, commissionId: id } });
    if (!asset) throw new NotFoundException('File not found');
    if (asset.kind === 'FINAL' && role === 'buyer' && c.status !== 'COMPLETED') {
      throw new ForbiddenException('The full-resolution file is released once the balance is paid');
    }
    const file = await this.storage.privateDownload(asset.path);
    const ext = asset.path.split('.').pop() ?? 'webp';
    return { file, ext, filename: `commission-${c.number}-${asset.kind.toLowerCase()}.${ext}`, download: asset.kind === 'FINAL' };
  }

  async review(user: AuthUser, id: string, rating: number, body: string) {
    const c = await this.load(id);
    this.requireRole(user, c, 'buyer');
    this.requireStatus(c, ['COMPLETED']);
    if (!c.artistId) throw new BadRequestException('This artist is no longer on Tulio');
    const exists = await this.prisma.review.findUnique({ where: { commissionId: id } });
    if (exists) throw new ConflictException('You already reviewed this commission');
    const review = await this.prisma.review.create({
      data: { authorId: user.id, artistId: c.artistId, commissionId: id, rating, body: plainText(body), kind: 'Commission' },
    });
    await this.notifyOther(user, c, `${user.displayName} left a ${rating}★ review for ${c.title}`, 'social');
    return review;
  }

  // ───────────── Timed jobs ─────────────

  /** Requests the artist never answered expire (policy: reply within 3 days). */
  async expireUnanswered(): Promise<number> {
    const stale = await this.prisma.commission.findMany({
      where: { status: 'REQUESTED', createdAt: { lt: new Date(Date.now() - REPLY_DAYS * DAY) } },
      select: { id: true, buyerId: true, artistId: true, title: true },
    });
    for (const c of stale) {
      await this.prisma.commission.update({
        where: { id: c.id },
        data: { status: 'DECLINED', declineReason: `The artist didn't reply within ${REPLY_DAYS} days` },
      });
      await this.conversations.systemMessage(c.id, `This request expired: the artist didn't reply within ${REPLY_DAYS} days.`);
      await this.realtime.notify(c.buyerId, { text: `Your request “${c.title}” expired without a reply`, link: `/commissions/${c.id}` });
      this.realtime.usersChanged([c.buyerId, c.artistId], 'commissions');
    }
    return stale.length;
  }

  /** Balance unpaid 14 days after the preview: deposit kept, files not released (cancellation table). */
  async expireUnpaidBalances(): Promise<number> {
    const overdue = await this.prisma.commission.findMany({
      where: { status: 'FINAL_PREVIEW', previewDeliveredAt: { lt: new Date(Date.now() - BALANCE_DUE_DAYS * DAY) } },
      select: { id: true, buyerId: true, artistId: true, title: true },
    });
    for (const c of overdue) {
      await this.prisma.commission.update({
        where: { id: c.id },
        data: { status: 'CANCELLED', cancelledAt: new Date(), cancelReason: 'Balance not paid in time', refundCents: 0 },
      });
      await this.conversations.systemMessage(
        c.id,
        `The balance wasn't paid within ${BALANCE_DUE_DAYS} days, so the commission closed. The deposit isn't refunded and the artist may reuse the work.`,
      );
      await this.realtime.notify(c.buyerId, { text: `${c.title} closed: the balance wasn't paid in time`, link: `/commissions/${c.id}` });
      await this.realtime.notify(c.artistId, { text: `${c.title} closed: the buyer didn't pay the balance`, link: `/commissions/${c.id}` });
    }
    return overdue.length;
  }

  // ───────────── Helpers ─────────────

  private async load(id: string): Promise<Commission> {
    const c = await this.prisma.commission.findUnique({ where: { id } });
    if (!c) throw new NotFoundException('Commission not found');
    return c;
  }

  private requireRole(user: AuthUser, c: Commission, role: 'buyer' | 'artist' | 'either'): 'buyer' | 'artist' {
    const actual = c.buyerId === user.id ? 'buyer' : c.artistId === user.id ? 'artist' : null;
    if (!actual) throw new NotFoundException('Commission not found');
    if (role !== 'either' && actual !== role) {
      throw new ForbiddenException(role === 'artist' ? 'Only the artist can do this' : 'Only the buyer can do this');
    }
    return actual;
  }

  private requireStatus(c: Commission, allowed: CommissionStatus[]) {
    if (!allowed.includes(c.status)) throw new ConflictException('This step is not available right now. Refresh the page.');
  }

  private async storeAsset(
    commissionId: string,
    kind: CommissionAssetKind,
    file: Express.Multer.File,
    opts: { maxSize: number; watermark?: boolean },
  ) {
    assertImage(file);
    const img = await processPublicImage(file.buffer, opts);
    const folder = ({ REFERENCE: 'commissions/references', SKETCH: 'commissions/sketches', PREVIEW: 'commissions/previews', FINAL: 'commissions/finals' } as const)[kind];
    const stored = await this.storage.upload(folder, img.ext, img.buffer, img.contentType);
    return this.prisma.commissionAsset.create({
      data: { commissionId, kind, path: stored.path, width: img.width, height: img.height },
    });
  }

  private async notifyOther(actor: AuthUser, c: Commission, text: string, push?: 'social') {
    const other = actor.id === c.buyerId ? c.artistId : c.buyerId;
    await this.realtime.notify(other, { text, link: `/commissions/${c.id}`, topic: 'commissions', push }, actor.id);
    this.realtime.usersChanged([c.buyerId, c.artistId], 'commissions');
    this.realtime.usersChanged([c.buyerId, c.artistId], 'messages');
  }
}
