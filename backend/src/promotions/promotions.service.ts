import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { Pricing, Prisma, Promotion, PromotionKind } from '@prisma/client';
import { isPublicArtwork } from '../artworks/visible';
import type { AuthUser } from '../common/interfaces/auth-user.interface';
import { formatMoney } from '../common/utils/money';
import { paginate, skipTake } from '../common/utils/pagination';
import { PrismaService } from '../database/prisma.service';
import { startOfToday } from '../common/utils/day';
import { PaymentsService } from '../payments/payments.service';
import { PricingService } from '../pricing/pricing.service';
import { RealtimeService } from '../realtime/realtime.service';
import { assertImage, processPublicImage } from '../storage/image.util';
import { StorageService } from '../storage/storage.service';
import type { AdminPromotionsQueryDto, CreateAdDto, PromoteDto, StopPromotionDto } from './promotions.dto';

const DAY = 86_400_000;
/** Keeps one member from filling every place, above all while promotion is free. */
const MAX_RUNNING = 5;
const LINK = '/studio/promote';

const include = {
  artwork: { select: { id: true, slug: true, title: true } },
  job: { select: { id: true, title: true } },
} satisfies Prisma.PromotionInclude;

const dayPrice = (p: Pricing, kind: PromotionKind): number =>
  ({ ARTWORK: p.artworkDayCents, PROFILE: p.profileDayCents, JOB: p.jobDayCents, AD: p.adDayCents })[kind];

/** Buying, reviewing and stopping promotions. Which ones a page shows is PlacementsService. */
@Injectable()
export class PromotionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly pricing: PricingService,
    private readonly payments: PaymentsService,
    private readonly storage: StorageService,
    private readonly realtime: RealtimeService,
  ) {}

  mine(user: AuthUser) {
    return this.prisma.promotion.findMany({ where: { ownerId: user.id }, orderBy: { createdAt: 'desc' }, take: 50, include, omit: { imagePath: true, paymentRef: true } });
  }

  /** Own artwork, profile or job post: already moderated content, so it starts at once. */
  async promote(user: AuthUser, dto: PromoteDto) {
    await this.checkOwner(user);
    const target = await this.target(user, dto);
    const running = await this.prisma.promotion.findFirst({
      where: { ownerId: user.id, kind: dto.kind, ...target, status: 'ACTIVE', endsAt: { gt: new Date() } },
      select: { endsAt: true },
    });
    if (running) throw new ConflictException(`This is already promoted until ${running.endsAt!.toISOString().slice(0, 10)}`);
    const now = new Date();
    await this.buy(user, dto.kind, dto.days, { ...target, status: 'ACTIVE', startsAt: now, endsAt: new Date(+now + dto.days * DAY) });
    return this.mine(user);
  }

  /** Company ads link outside Tulio, so staff look at each one first. Its days start when it is approved. */
  async createAd(user: AuthUser, { days, ...ad }: CreateAdDto, file?: Express.Multer.File) {
    await this.checkOwner(user);
    if (!file) throw new BadRequestException('Add a picture for the ad');
    assertImage(file);
    const img = await processPublicImage(file.buffer, { maxSize: 1200 });
    const stored = await this.storage.upload('ads', img.ext, img.buffer, img.contentType);
    try {
      await this.buy(user, 'AD', days, { ...ad, status: 'REVIEW', imagePath: stored.path, imageUrl: stored.publicUrl });
    } catch (err) {
      await this.storage.remove([stored.path]);
      throw err;
    }
    this.realtime.staffChanged('promotions');
    this.realtime.staffNotice({ text: `New ad to review: ${ad.company}`, link: '/promotions', topic: 'promotions' });
    return this.mine(user);
  }

  /** The owner stops early. Unused days aren't refunded. */
  async stop(user: AuthUser, id: string) {
    const res = await this.prisma.promotion.updateMany({
      where: { id, ownerId: user.id, status: 'ACTIVE', endsAt: { gt: new Date() } },
      data: { endsAt: new Date() },
    });
    if (res.count !== 1) throw new ConflictException('This promotion is not running');
    return this.mine(user);
  }

  async click(id: string) {
    await this.prisma.promotion.updateMany({ where: { id, status: 'ACTIVE', endsAt: { gt: new Date() } }, data: { clicks: { increment: 1 } } });
  }

  private async checkOwner(user: AuthUser) {
    if (!user.adultConfirmed) throw new ForbiddenException('Confirm you are 18 or older to promote on Tulio');
    const count = await this.prisma.promotion.count({
      where: { ownerId: user.id, OR: [{ status: 'REVIEW' }, { status: 'ACTIVE', endsAt: { gt: new Date() } }] },
    });
    if (count >= MAX_RUNNING) throw new ConflictException(`You can have ${MAX_RUNNING} promotions at once`);
  }

  private async target(user: AuthUser, dto: PromoteDto): Promise<{ artworkId?: string; jobId?: string }> {
    if (dto.kind === 'ARTWORK') {
      const a = await this.prisma.artwork.findFirst({
        where: { id: dto.targetId, artistId: user.id },
        select: { id: true, status: true, isMature: true, aiGenerated: true, hiddenByPlan: true, artist: { select: { isActive: true } } },
      });
      if (!a) throw new NotFoundException('Artwork not found');
      if (!isPublicArtwork(a)) throw new BadRequestException('Only published artworks can be promoted');
      if (a.aiGenerated) throw new BadRequestException('AI-generated work can’t be promoted');
      if (a.isMature) throw new BadRequestException('Work marked mature can’t be promoted');
      return { artworkId: a.id };
    }
    if (dto.kind === 'JOB') {
      const j = await this.prisma.jobPost.findFirst({ where: { id: dto.targetId, posterId: user.id }, select: { id: true, status: true, deadline: true } });
      if (!j) throw new NotFoundException('Job not found');
      if (j.status !== 'OPEN' || j.deadline < startOfToday()) throw new BadRequestException('Only open jobs can be promoted');
      return { jobId: j.id };
    }
    return {};
  }

  private async buy(user: AuthUser, kind: PromotionKind, days: number, data: Omit<Prisma.PromotionUncheckedCreateInput, 'ownerId' | 'kind' | 'days' | 'totalCents'>) {
    const totalCents = dayPrice(await this.pricing.get(), kind) * days;
    const payment = totalCents ? await this.payments.charge({ amountCents: totalCents, description: `Promotion, ${days} days`, buyerId: user.id }) : null;
    try {
      await this.prisma.promotion.create({ data: { ...data, ownerId: user.id, kind, days, totalCents, paymentRef: payment?.ref } });
    } catch (err) {
      if (payment) await this.payments.refund(payment.ref, totalCents, 'promotion not recorded');
      throw err;
    }
  }

  // ───────────── Staff ─────────────

  async adminList(q: AdminPromotionsQueryDto) {
    const where = q.status ? { status: q.status } : {};
    const [rows, total] = await Promise.all([
      this.prisma.promotion.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        ...skipTake(q.page, q.limit),
        include: { ...include, owner: { select: { id: true, username: true, displayName: true } } },
        omit: { imagePath: true },
      }),
      this.prisma.promotion.count({ where }),
    ]);
    return paginate(rows, total, q.page, q.limit);
  }

  async approve(id: string) {
    const p = await this.load(id);
    const now = new Date();
    const res = await this.prisma.promotion.updateMany({
      where: { id, status: 'REVIEW' },
      data: { status: 'ACTIVE', startsAt: now, endsAt: new Date(+now + p.days * DAY) },
    });
    if (res.count !== 1) throw new ConflictException('This ad was already reviewed');
    await this.realtime.notify(p.ownerId, { text: `Your ad “${p.headline}” is approved and running.`, link: LINK, topic: 'promotions' });
    return { id, name: p.headline ?? p.kind };
  }

  /** Rejects an ad waiting for review, or takes down a running promotion. */
  async takeDown(id: string, dto: StopPromotionDto) {
    const p = await this.load(id);
    const now = new Date();
    const waiting = p.status === 'REVIEW';
    if (!waiting && (p.status !== 'ACTIVE' || !p.endsAt || p.endsAt <= now)) throw new ConflictException('This promotion is not running');
    const unused = waiting ? 1 : (+p.endsAt! - +now) / (p.days * DAY);
    const refundCents = dto.refund ? Math.floor(p.totalCents * Math.min(1, unused)) : 0;
    const res = await this.prisma.promotion.updateMany({
      where: { id, status: p.status },
      data: { status: waiting ? 'REJECTED' : 'REMOVED', staffNote: dto.note, refundCents, ...(waiting ? {} : { endsAt: now }) },
    });
    if (res.count !== 1) throw new ConflictException('This promotion changed. Refresh and try again.');
    await this.payments.refund(p.paymentRef, refundCents, `promotion ${id}`);
    await this.realtime.notify(p.ownerId, {
      text: `Your promotion was ${waiting ? 'not approved' : 'removed'}: ${dto.note}${refundCents ? ` You get ${formatMoney(refundCents)} back.` : ''}`,
      link: LINK,
      topic: 'promotions',
      push: 'always',
    });
    return { id, name: p.headline ?? p.kind };
  }

  private async load(id: string): Promise<Promotion> {
    const p = await this.prisma.promotion.findUnique({ where: { id } });
    if (!p) throw new NotFoundException('Promotion not found');
    return p;
  }
}
