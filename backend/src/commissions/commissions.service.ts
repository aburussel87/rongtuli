import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Commission, CommissionAssetKind, CommissionForm, CommissionStatus, Pricing, Prisma, TransferStatus } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { ConversationsService } from '../conversations/conversations.service';
import { PaymentsService } from '../payments/payments.service';
import { PayoutsService } from '../payouts/payouts.service';
import { RealtimeService } from '../realtime/realtime.service';
import { feesFor } from '../pricing/fees';
import { PricingService } from '../pricing/pricing.service';
import { StorageService } from '../storage/storage.service';
import { assertImage, EXT_FOR, MIME_FOR, processPublicImage } from '../storage/image.util';
import { ACTIVE_COMMISSION } from '../profiles/profiles.service';
import { PUBLIC_MEMBER, can, type AuthUser } from '../common/interfaces/auth-user.interface';
import { addDays, startOfToday } from '../common/utils/day';
import { formatMoney } from '../common/utils/money';
import { paginate, skipTake } from '../common/utils/pagination';
import { plainText } from '../common/utils/sanitize';
import { ExperienceService, POINTS } from '../experience/experience.service';
import { transferLink, transferLinkSelect } from '../ownership/sale';
import { TransfersService } from '../ownership/transfers.service';
import { shippingColumns } from '../places/address';
import type { ShippingAddressDto } from '../shop/dto/shop.dto';
import { caseUntil, isLate, MAX_EXTENSIONS, moreTime, timeFrame, WORKING } from './rules';
import type {
  ChangesDto,
  CommissionsQueryDto,
  CreateCommissionDto,
  QuoteCommissionDto,
  SentDto,
} from './dto/commission.dto';

const DAY = 86_400_000;
export const REPLY_DAYS = 3;
const MAX_REFERENCES = 5;

const STAGES = (form: CommissionForm | null) =>
  form === null
    ? ['Requested', 'Paid and held', 'Sketch review', 'Colour pass', 'Delivered', 'Confirmed']
    : ['Requested', 'Paid and held', 'Sketch review', 'Final piece', form === 'DIGITAL' ? 'Ownership' : 'On its way', 'Confirmed'];

const STAGE_INDEX: Partial<Record<CommissionStatus, number>> = {
  REQUESTED: 1,
  QUOTED: 1,
  ACCEPTED: 1,
  IN_PROGRESS: 2,
  SKETCH_REVIEW: 2,
  COLOUR_PASS: 3,
  FINAL_PREVIEW: 5,
  DISPUTED: 5,
  COMPLETED: 6,
};

const SETTLED: CommissionStatus[] = ['COMPLETED', 'DECLINED', 'CANCELLED', 'DISPUTED'];
/** Paid, and the money is still with Tulio: either side can open a case. */
export const HELD_COMMISSION: CommissionStatus[] = ['IN_PROGRESS', 'SKETCH_REVIEW', 'COLOUR_PASS', 'FINAL_PREVIEW'];

const person = { select: { id: true, username: true, displayName: true, avatarUrl: true, location: true } } as const;

const detailInclude = {
  buyer: person,
  artist: person,
  assets: { orderBy: { createdAt: 'asc' as const }, select: { id: true, kind: true, width: true, height: true, createdAt: true } },
  conversation: { select: { id: true } },
  reviews: { select: { id: true, rating: true, body: true } },
  extensions: { orderBy: { createdAt: 'asc' as const }, omit: { commissionId: true } },
  transfer: { select: transferLinkSelect },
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
    private readonly pricing: PricingService,
    private readonly storage: StorageService,
    private readonly transfers: TransfersService,
    private readonly experience: ExperienceService,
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
        sellingPausedAt: true,
        commissionPackages: {
          where: { isActive: true },
          orderBy: [{ position: 'asc' }, { priceCents: 'asc' }],
          select: { id: true, name: true, description: true, priceCents: true, turnaroundDays: true },
        },
      },
    });
    if (!artist) throw new NotFoundException('Artist not found');
    const active = await this.prisma.commission.count({ where: { artistId: artist.id, status: ACTIVE_COMMISSION } });
    const { commissionPackages, sellingPausedAt, ...rest } = artist;
    return {
      ...rest,
      // An artist whose plan lapsed takes no new orders.
      commissionsOpen: artist.commissionsOpen && !sellingPausedAt,
      packages: commissionPackages,
      slotsLeft: Math.max(0, artist.commissionSlots - active),
      changeRoundsIncluded: 2,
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
        form: c.form,
        incompleteAt: c.incompleteAt,
        arrivedAt: c.previewDeliveredAt,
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

  async adminList(page: number, limit: number, statuses?: CommissionStatus[]) {
    const where: Prisma.CommissionWhereInput = statuses ? { status: { in: statuses } } : {};
    const [rows, total] = await Promise.all([
      this.prisma.commission.findMany({ where, orderBy: { updatedAt: 'desc' }, ...skipTake(page, limit), include: { buyer: person, artist: person } }),
      this.prisma.commission.count({ where }),
    ]);
    return paginate(rows, total, page, limit);
  }

  async get(user: AuthUser, id: string) {
    const c = await this.prisma.commission.findUnique({ where: { id }, include: detailInclude });
    if (!c || (c.buyerId !== user.id && c.artistId !== user.id && !can(user, 'commissions'))) {
      throw new NotFoundException('Commission not found');
    }
    return this.toDto(c, await this.pricing.get(), user);
  }

  private toDto(c: CommissionRow, prices: Pricing, viewer: AuthUser) {
    const role = viewer.id === c.buyerId ? 'buyer' : viewer.id === c.artistId ? 'artist' : 'staff';
    // Handed in, but the buyer doesn't have it yet.
    const onItsWay = c.status === 'FINAL_PREVIEW' && c.form !== null && !c.previewDeliveredAt;
    const current = onItsWay ? 4 : STAGE_INDEX[c.status];
    const stages = STAGES(c.form).map((label, i) => ({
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
    const isBuyer = role === 'buyer';
    const isArtist = role === 'artist';
    // Before paying: today's fees. Afterwards: what was fixed at payment.
    const fees = c.quoteCents !== null && !c.paidAt ? feesFor(prices, c.quoteCents) : null;
    const owedCents = Math.max(0, (c.quoteCents ?? 0) - c.paidCents);
    const running = !c.incompleteAt;
    const asked = c.extensions.find((e) => e.status === 'ASKED');
    const timed = !!c.workDueDate && WORKING.includes(c.status);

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
      paidCents: c.paidCents,
      /** Still to pay. Zero once paid in full; only older commissions, which paid half first, owe the rest at the end. */
      owedCents,
      ...(isArtist ? {} : { buyerFeeCents: fees?.buyerCents ?? c.buyerFeeCents }),
      ...(isBuyer ? {} : { artistFeeCents: fees?.sellerCents ?? c.platformFeeCents ?? 0 }),
      refundCents: c.refundCents,
      dueDate: c.dueDate,
      form: c.form,
      deliveryDays: c.deliveryDays,
      /** Until when the artist hands it in or posts it. Null: there is no time frame. */
      workDueDate: c.workDueDate,
      /** The time ran out: refunded after `caseUntil`, unless there is a case or more time. */
      incompleteAt: c.incompleteAt,
      /** The buyer has it: a parcel that arrived, or the ownership. */
      arrivedAt: c.previewDeliveredAt,
      caseUntil: caseUntil(c),
      extensions: c.extensions,
      // The artist gets the address once it is paid.
      shipTo: c.shipName && { name: c.shipName, street: c.shipStreet, city: c.shipCity, postcode: c.shipPostcode, country: c.shipCountry, place: c.shipPlace },
      carrier: c.carrier,
      trackingNumber: c.trackingNumber,
      transfer: c.transfer && transferLink(c.transfer),
      status: c.status,
      declineReason: c.declineReason,
      cancelReason: c.cancelReason,
      changeRoundsIncluded: c.changeRoundsIncluded,
      changeRoundsUsed: c.changeRoundsUsed,
      timestamps: {
        createdAt: c.createdAt,
        quotedAt: c.quotedAt,
        acceptedAt: c.acceptedAt,
        paidAt: c.paidAt,
        sketchDeliveredAt: c.sketchDeliveredAt,
        handedInAt: c.handedInAt,
        shippedAt: c.shippedAt,
        previewDeliveredAt: c.previewDeliveredAt,
        confirmedAt: c.confirmedAt,
        cancelledAt: c.cancelledAt,
      },
      // Silence counts as confirmed after this.
      autoConfirmAt:
        c.status === 'FINAL_PREVIEW' && c.previewDeliveredAt && owedCents === 0
          ? new Date(c.previewDeliveredAt.getTime() + prices.autoConfirmDays * DAY)
          : null,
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
        uploadSketch: isArtist && running && ['IN_PROGRESS', 'SKETCH_REVIEW'].includes(c.status),
        reviewSketch: isBuyer && c.status === 'SKETCH_REVIEW',
        requestChanges: isBuyer && c.status === 'SKETCH_REVIEW' && c.changeRoundsUsed < c.changeRoundsIncluded,
        uploadPreview: isArtist && running && this.canHandIn(c, c.transfer?.status),
        markArrived: isArtist && onItsWay && c.form === 'HARD_COPY',
        askForTime: isArtist && running && timed && !asked && c.extensions.length < MAX_EXTENSIONS,
        answerTime: isBuyer && !!asked && WORKING.includes(c.status),
        giveTime: isBuyer && timed && !asked,
        confirm: isBuyer && c.status === 'FINAL_PREVIEW' && (c.form !== 'DIGITAL' || !!c.previewDeliveredAt),
        cancel: (isArtist && !SETTLED.includes(c.status)) || (isBuyer && !SETTLED.includes(c.status) && !c.paidAt),
        review: isBuyer && c.status === 'COMPLETED' && c.reviews.length === 0,
        dispute: (isBuyer || isArtist) && HELD_COMMISSION.includes(c.status),
      },
      cancelOutcome: this.cancelOutcome(c, role),
    };
  }

  /** Handing in the finished piece, or changing it as long as the buyer has nothing of it. */
  private canHandIn(c: Commission, transfer?: TransferStatus): boolean {
    if (c.status === 'COLOUR_PASS') return true;
    if (c.status !== 'FINAL_PREVIEW' || c.form === 'HARD_COPY') return false;
    return c.form === null || transfer === 'WAITING';
  }

  /** What cancelling now would mean for the viewer, shown before they confirm. */
  private cancelOutcome(c: Commission, role: string): string | null {
    if (!['buyer', 'artist'].includes(role)) return null;
    if (!c.paidAt) return 'Nothing has been charged, so nothing is owed.';
    if (role === 'artist') return `The buyer gets everything back: ${formatMoney(c.paidCents + c.buyerFeeCents)}. It counts as not finished, so you lose ${-POINTS.INCOMPLETE} experience points.`;
    return null;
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
          form: dto.form,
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

  /**
   * A chosen job application becomes a commission that is already quoted, so paying, the work and
   * any case run like every other commission. Called inside the transaction that picks the artist.
   */
  async createFromJob(
    job: { posterId: string; title: string; description: string; form: CommissionForm | null; neededBy: Date | null },
    application: { artistId: string; priceCents: number; dueDate: Date; deliveryDays: number; message: string },
    artistName: string,
    tx: Prisma.TransactionClient,
  ): Promise<string> {
    const c = await tx.commission.create({
      data: {
        buyerId: job.posterId,
        artistId: application.artistId,
        packageName: 'Job',
        title: job.title,
        brief: job.description.slice(0, 3000),
        intendedUse: 'COMMERCIAL',
        startingPriceCents: application.priceCents,
        quoteCents: application.priceCents,
        quoteNote: application.message.slice(0, 1000),
        form: job.form,
        neededBy: job.neededBy,
        ...timeFrame(job.form, application.dueDate, application.deliveryDays),
        status: 'QUOTED',
        quotedAt: new Date(),
      },
    });
    await this.conversations.createForCommission(c.id, [job.posterId, application.artistId], tx);
    await this.conversations.systemMessage(
      c.id,
      `${artistName} was chosen for the job “${job.title}” at ${formatMoney(application.priceCents)}. The work starts once it is paid; Tulio holds the payment until you both confirm.`,
      tx,
    );
    return c.id;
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
    const time = timeFrame(c.form, due, dto.deliveryDays);
    if (time.workDueDate <= startOfToday()) {
      throw new BadRequestException(time.deliveryDays ? `That leaves no time for the work: delivery takes ${time.deliveryDays} days of it` : 'The due date must be at least a day away');
    }
    await this.prisma.$transaction(async (tx) => {
      await this.move(tx, c, {
        status: 'QUOTED',
        quoteCents: dto.quoteCents,
        quoteNote: dto.note ? plainText(dto.note) : null,
        ...time,
        quotedAt: new Date(),
      });
      await this.conversations.systemMessage(
        id,
        `${user.displayName} sent a quote: ${formatMoney(dto.quoteCents)}, due ${due.toISOString().slice(0, 10)}.${dto.note ? ` “${plainText(dto.note)}”` : ''}`,
        tx,
      );
    });
    await this.notifyOther(user, c, `${user.displayName} sent a quote for ${c.title}: ${formatMoney(dto.quoteCents)}`);
    return this.get(user, id);
  }

  async decline(user: AuthUser, id: string, reason?: string) {
    const c = await this.load(id);
    this.requireRole(user, c, 'artist');
    this.requireStatus(c, ['REQUESTED', 'QUOTED']);
    await this.prisma.$transaction(async (tx) => {
      await this.move(tx, c, { status: 'DECLINED', declineReason: reason ?? null });
      await this.conversations.systemMessage(id, `${user.displayName} declined the request.${reason ? ` “${reason}”` : ''}`, tx);
    });
    await this.notifyOther(user, c, `${user.displayName} declined your commission request (${c.title})`);
    return this.get(user, id);
  }

  // ───────────── Buyer: accept & pay ─────────────

  /** The full price is paid now and held by Tulio until both sides confirm. */

  async accept(user: AuthUser, id: string, shipping?: ShippingAddressDto) {
    const c = await this.load(id);
    this.requireRole(user, c, 'buyer');
    this.requireStatus(c, ['QUOTED']);
    if (c.form === 'HARD_COPY' && !shipping) throw new BadRequestException('Add the address it should go to. If you don’t see where, update the Tulio app or use the website.');
    if (isLate(c)) throw new ConflictException('The dates of this quote have passed. Ask the artist for a new one.');
    if (!user.adultConfirmed) throw new ForbiddenException('Confirm you are 18 or older to commission an artist');
    if (c.artistId) {
      const artist = await this.prisma.user.findUnique({ where: { id: c.artistId }, select: { commissionSlots: true, sellingPausedAt: true } });
      if (artist?.sellingPausedAt) throw new ConflictException('This artist is not taking new orders right now');
      const active = await this.prisma.commission.count({ where: { artistId: c.artistId, status: ACTIVE_COMMISSION } });
      if (artist && active >= artist.commissionSlots) {
        throw new ConflictException('The artist’s slots filled up. Message them to arrange a start date.');
      }
    }
    // Before anything is paid: a wrong area stops it here.
    const address = shipping ? shippingColumns(shipping) : {};
    const quote = c.quoteCents!;
    const fees = feesFor(await this.pricing.get(), quote);
    const total = quote + fees.buyerCents;
    const payment = await this.payments.charge({ amountCents: total, description: `Commission #${c.number}`, buyerId: user.id });
    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      // Conditional update guards against a double click paying twice.
      const res = await tx.commission.updateMany({
        where: { id, status: 'QUOTED', quoteCents: quote },
        data: {
          status: 'IN_PROGRESS',
          acceptedAt: now,
          paidAt: now,
          paidCents: quote,
          paymentRef: payment.ref,
          buyerFeeCents: fees.buyerCents,
          platformFeeCents: fees.sellerCents,
          paymentFeeCents: fees.paymentCents,
          ...(c.form === 'HARD_COPY' && shipping
            ? address
            : {}),
        },
      });
      if (res.count !== 1) throw new ConflictException('This quote changed. Refresh and try again.');
      await this.conversations.systemMessage(
        id,
        `${user.displayName} accepted the quote and paid ${formatMoney(quote)}. Tulio holds the payment until you both confirm the finished piece.`,
        tx,
      );
    }).catch(async (err) => {
      await this.payments.refund(payment.ref, total, 'commission payment not recorded');
      throw err;
    });
    await this.notifyOther(user, c, `${c.title} is paid in full and held by Tulio. You can start the sketch.`);
    return this.get(user, id);
  }

  /**
   * Moves a commission on, unless it changed since `c` was read: an upload takes a while, and meanwhile
   * the buyer may have paid, or a case may have been opened or decided.
   */
  private async move(tx: Prisma.TransactionClient, c: { id: string; status: CommissionStatus }, data: Prisma.CommissionUpdateManyMutationInput) {
    const res = await tx.commission.updateMany({ where: { id: c.id, status: c.status }, data });
    if (res.count !== 1) throw new ConflictException('This commission changed. Refresh and try again.');
  }

  // ───────────── Artist: sketch ─────────────

  async uploadSketch(user: AuthUser, id: string, file: Express.Multer.File) {
    const c = await this.load(id);
    this.requireRole(user, c, 'artist');
    this.requireStatus(c, ['IN_PROGRESS', 'SKETCH_REVIEW']);
    this.requireTime(c);
    await this.storeAsset(id, 'SKETCH', file, { maxSize: 2000 });
    await this.prisma.$transaction(async (tx) => {
      await this.move(tx, c, { status: 'SKETCH_REVIEW', sketchDeliveredAt: c.sketchDeliveredAt ?? new Date() });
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
      await this.move(tx, c, { status: 'COLOUR_PASS', ...(await this.timeWaited(c)) });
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
      await this.move(tx, c, { status: 'IN_PROGRESS', changeRoundsUsed: { increment: 1 }, ...(await this.timeWaited(c)) });
      await this.conversations.systemMessage(
        id,
        `${user.displayName} asked for changes (round ${c.changeRoundsUsed + 1} of ${c.changeRoundsIncluded}): “${plainText(dto.note)}”`,
        tx,
      );
    });
    await this.notifyOther(user, c, `${user.displayName} asked for changes to the sketch for ${c.title}`);
    return this.get(user, id);
  }

  // ───────────── Artist: deliver the finished piece ─────────────

  async uploadPreview(user: AuthUser, id: string, file: Express.Multer.File, sent: SentDto = {}) {
    const c = await this.load(id);
    this.requireRole(user, c, 'artist');
    const transfer = await this.prisma.ownershipTransfer.findUnique({ where: { commissionId: id }, select: { status: true } });
    if (!this.canHandIn(c, transfer?.status)) throw new ConflictException('This step is not available right now. Refresh the page.');
    this.requireTime(c);
    const now = new Date();
    const handedIn = { status: 'FINAL_PREVIEW' as const, handedInAt: c.handedInAt ?? now };
    const { autoConfirmDays } = await this.pricing.get();
    const step = {
      // Posted: the picture shows the buyer what is on its way.
      HARD_COPY: {
        picture: { maxSize: 1600 },
        data: { ...handedIn, shippedAt: now, carrier: sent.carrier ?? null, trackingNumber: sent.trackingNumber ?? null },
        message: `${user.displayName} finished the piece and sent it${sent.carrier ? ` with ${sent.carrier}` : ''}${sent.trackingNumber ? ` (${sent.trackingNumber})` : ''}. Confirm it when you have it, or open a case if something is wrong.`,
        notice: `${c.title} is finished and on its way to you.`,
      },
      // The original is locked and stays the artist's until it is transferred. We only ever get this small copy.
      DIGITAL: {
        picture: { maxSize: 1200, watermark: true },
        data: handedIn,
        message: `${user.displayName} finished the piece and locked the original. Next, its ownership goes to the buyer.`,
        notice: `${c.title} is finished. Look at it, and get your keys ready to become its owner.`,
      },
      OLD: {
        picture: { maxSize: 1400, watermark: true },
        data: { ...handedIn, previewDeliveredAt: now },
        message: `${user.displayName} delivered the finished piece. Confirm it to get the full-resolution file, or open a case if it isn't what you agreed. Without an answer it counts as confirmed after ${autoConfirmDays} days.`,
        notice: `${c.title} is finished. Look at it and confirm to get the full-resolution file.`,
      },
    }[c.form ?? 'OLD'];
    if (c.form === 'DIGITAL' && !(await this.prisma.original.count({ where: { commissionId: id } }))) {
      throw new BadRequestException('Digital work is handed in with its locked original. Update the Tulio app, or use the website.');
    }

    const kind = assertImage(file);
    const old = await this.prisma.commissionAsset.findMany({ where: { commissionId: id, kind: { in: ['FINAL', 'PREVIEW'] } } });
    if (c.form === null) {
      // From before there were locked originals: the untouched file is released when the buyer confirms.
      const final = await this.storage.upload('commissions/finals', EXT_FOR[kind], file.buffer, MIME_FOR[kind]);
      await this.prisma.commissionAsset.create({ data: { commissionId: id, kind: 'FINAL', path: final.path } });
    }
    await this.storeAsset(id, 'PREVIEW', file, step.picture);
    await this.prisma.commissionAsset.deleteMany({ where: { id: { in: old.map((a) => a.id) } } });
    await this.storage.remove(old.map((a) => a.path));

    await this.prisma.$transaction(async (tx) => {
      await this.move(tx, c, step.data);
      if (c.form === 'DIGITAL') await this.transfers.openForCommission(tx, c);
      await this.conversations.systemMessage(id, step.message, tx);
    });
    await this.notifyOther(user, c, step.notice);
    return this.get(user, id);
  }

  /** Posted work arrived: the artist says so, or it was sent so long ago that it must have (`user` is null). */
  async markArrived(user: AuthUser | null, id: string) {
    const c = await this.load(id);
    if (user) this.requireRole(user, c, 'artist');
    if (user && c.form !== 'HARD_COPY') throw new ConflictException('This step is not available right now. Refresh the page.');
    const { count } = await this.prisma.commission.updateMany({ where: { id, status: 'FINAL_PREVIEW', previewDeliveredAt: null, shippedAt: { not: null } }, data: { previewDeliveredAt: new Date() } });
    if (!count) throw new ConflictException('This step is not available right now. Refresh the page.');
    const { autoConfirmDays } = await this.pricing.get();
    await this.conversations.systemMessage(id, `The piece counts as arrived. Without an answer it is confirmed after ${autoConfirmDays} days.`);
    await this.realtime.notify(c.buyerId, { text: `Did ${c.title} arrive? Confirm it, or tell us about a problem within ${autoConfirmDays} days.`, link: `/commissions/${id}`, topic: 'commissions' }, user?.id);
    this.realtime.usersChanged([c.buyerId, c.artistId], 'commissions');
    return user && this.get(user, id);
  }

  /** The buyer is happy: both sides have confirmed, so the artist is paid and the file is released. */
  async confirm(user: AuthUser, id: string) {
    const c = await this.load(id);
    this.requireRole(user, c, 'buyer');
    this.requireStatus(c, ['FINAL_PREVIEW']);
    if (c.form === 'DIGITAL' && !c.previewDeliveredAt) throw new ConflictException('Accept the ownership of the original first. If you don’t see how, update the Tulio app or use the website.');
    // Only commissions from before full payment up front still owe their second half.
    const owed = Math.max(0, (c.quoteCents ?? 0) - c.paidCents);
    const payment = owed ? await this.payments.charge({ amountCents: owed, description: `Commission #${c.number} balance`, buyerId: user.id }) : null;
    try {
      await this.complete(id, { paidNow: owed, message: `${user.displayName} confirmed the finished piece. The payment is released to the artist.` });
    } catch (err) {
      if (payment) await this.payments.refund(payment.ref, owed, 'balance not recorded');
      throw err;
    }
    await this.notifyOther(user, c, `${user.displayName} confirmed ${c.title}. Your payment is released.`);
    return this.get(user, id);
  }

  /** Releases the held payment to the artist, minus `refundCents` that went back to the buyer. */
  async complete(id: string, { from = 'FINAL_PREVIEW', refundCents = 0, paidNow = 0, message }: { from?: CommissionStatus; refundCents?: number; paidNow?: number; message: string }) {
    await this.prisma.$transaction(async (tx) => {
      // Conditional, so a double click or a case opened meanwhile can't release it twice.
      const res = await tx.commission.updateMany({
        where: { id, status: from },
        data: {
          status: 'COMPLETED',
          confirmedAt: new Date(),
          ...(paidNow ? { paidCents: { increment: paidNow } } : {}),
          ...(refundCents ? { refundCents } : {}),
        },
      });
      if (res.count !== 1) throw new ConflictException('This commission changed. Refresh and try again.');
      const c = await tx.commission.findUniqueOrThrow({ where: { id } });
      await this.payouts.forCommission(c, refundCents, tx);
      await this.transfers.settle(tx, { commissionId: id });
      const onTime = c.handedInAt && c.workDueDate && c.handedInAt < addDays(c.workDueDate, 1);
      if (!refundCents) await this.experience.record(tx, c, 'FINISHED', ...(onTime ? (['ON_TIME'] as const) : []));
      await this.conversations.systemMessage(id, message, tx);
    });
  }

  // ───────────── Cancel ─────────────

  /**
   * Before payment either side can walk away. After it, the artist can still cancel (the buyer gets
   * everything back), but a buyer who wants a refund opens a case: custom work is made for one person.
   */
  async cancel(user: AuthUser, id: string, reason?: string) {
    const c = await this.load(id);
    const role = this.requireRole(user, c, 'either');
    if (SETTLED.includes(c.status)) throw new ConflictException('This commission can no longer be cancelled');
    if (role === 'buyer' && c.paidAt) {
      throw new ConflictException('Paid commissions can only be refunded for a valid reason. Open a case and our team will decide.');
    }
    const refund = paidFor(c);
    await this.giveBack(c, {
      reason: reason ?? null,
      message: `${user.displayName} cancelled the commission.${reason ? ` “${reason}”` : ''}${refund ? ` ${formatMoney(refund)} goes back to the buyer.` : ''}`,
      why: `cancelled by ${role}`,
    });
    await this.notifyOther(user, c, `${user.displayName} cancelled the commission ${c.title}`);
    return this.get(user, id);
  }

  /**
   * It ends without the work: everything paid goes back to the buyer, a transferred original goes back to the artist,
   * and once it was paid it counts as not finished. Only if it still stands as in `c`.
   */
  async giveBack(c: Commission, { reason, message, why }: { reason: string | null; message: string; why: string }) {
    const refundCents = paidFor(c);
    await this.prisma.$transaction(async (tx) => {
      const res = await tx.commission.updateMany({
        where: { id: c.id, status: c.status, paidCents: c.paidCents, incompleteAt: c.incompleteAt },
        data: { status: 'CANCELLED', cancelledAt: new Date(), cancelReason: reason, refundCents },
      });
      if (res.count !== 1) throw new ConflictException('This commission changed. Refresh and try again.');
      await this.payouts.cancel({ commissionId: c.id }, tx);
      await this.transfers.undo(tx, { commissionId: c.id });
      if (refundCents) await this.experience.record(tx, c, 'INCOMPLETE');
      await this.conversations.systemMessage(c.id, message, tx);
    });
    await this.payments.refund(c.paymentRef, refundCents, `commission #${c.number} ${why}`);
  }

  // ───────────── Files ─────────────

  async asset(user: AuthUser, id: string, assetId: string) {
    const c = await this.load(id);
    const role = c.buyerId === user.id ? 'buyer' : c.artistId === user.id ? 'artist' : can(user, 'commissions') ? 'staff' : null;
    if (!role) throw new NotFoundException('File not found');
    const asset = await this.prisma.commissionAsset.findFirst({ where: { id: assetId, commissionId: id } });
    if (!asset) throw new NotFoundException('File not found');
    if (asset.kind === 'FINAL' && role === 'buyer' && c.status !== 'COMPLETED') {
      throw new ForbiddenException('The full-resolution file is released once you confirm the piece');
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
      const { count } = await this.prisma.commission.updateMany({
        where: { id: c.id, status: 'REQUESTED' },
        data: { status: 'DECLINED', declineReason: `The artist didn't reply within ${REPLY_DAYS} days` },
      });
      if (!count) continue; // Answered in the meantime.
      await this.conversations.systemMessage(c.id, `This request expired: the artist didn't reply within ${REPLY_DAYS} days.`);
      await this.realtime.notify(c.buyerId, { text: `Your request “${c.title}” expired without a reply`, link: `/commissions/${c.id}` });
      this.realtime.usersChanged([c.buyerId, c.artistId], 'commissions');
    }
    return stale.length;
  }

  /** Buyers who said nothing for the auto-confirm period after delivery count as satisfied. */
  async confirmSilent(): Promise<number> {
    const { autoConfirmDays } = await this.pricing.get();
    const due = await this.prisma.commission.findMany({
      where: { status: 'FINAL_PREVIEW', previewDeliveredAt: { lt: new Date(Date.now() - autoConfirmDays * DAY) } },
    });
    let done = 0;
    for (const c of due) {
      // Half-paid ones from before full payment up front wait for the buyer: nobody is charged without asking.
      if (c.paidCents < (c.quoteCents ?? 0)) continue;
      const text = `${c.title} was confirmed automatically, ${autoConfirmDays} days after delivery`;
      // A case opened this very moment wins.
      if (!(await this.complete(c.id, { message: `${text}. The payment is released to the artist.` }).then(() => true, () => false))) continue;
      done++;
      await this.realtime.notify(c.buyerId, { text: `${text}. Your file is ready.`, link: `/commissions/${c.id}`, topic: 'commissions' });
      await this.realtime.notify(c.artistId, { text: `${text}. Your payment is released.`, link: `/commissions/${c.id}`, topic: 'commissions' });
      this.realtime.usersChanged([c.buyerId, c.artistId], 'commissions');
    }
    return done;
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

  private requireTime(c: Commission) {
    if (c.incompleteAt) throw new ConflictException('The time for this commission is over. The buyer can give you more, or either of you can open a case.');
  }

  /** The days the buyer took to look at the sketch are not the artist's: both dates move by them. */
  private async timeWaited(c: Commission) {
    if (!c.workDueDate) return {};
    const sketch = await this.prisma.commissionAsset.findFirst({ where: { commissionId: c.id, kind: 'SKETCH' }, orderBy: { createdAt: 'desc' }, select: { createdAt: true } });
    const days = sketch ? Math.ceil((Date.now() - sketch.createdAt.getTime()) / DAY) : 0;
    return days > 0 ? moreTime(c, days) : {};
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

/** Everything the buyer paid, fees included. */
export const paidFor = (c: Pick<Commission, 'paidCents' | 'buyerFeeCents'>) => c.paidCents + c.buyerFeeCents;
