import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, type ArtistPlan, type Pricing } from '@prisma/client';
import type { AuthUser } from '../common/interfaces/auth-user.interface';
import { formatMoney } from '../common/utils/money';
import { paginate, skipTake } from '../common/utils/pagination';
import { PrismaService } from '../database/prisma.service';
import { PaymentsService } from '../payments/payments.service';
import { PricingService } from '../pricing/pricing.service';
import { RealtimeService } from '../realtime/realtime.service';
import { FREE_ARTWORKS } from '../pricing/free-plan';
import { addMonths } from './add-months';
import { FreePlanService } from './free-plan.service';
import { LAST_PAYMENT, giftEnd, giftOf } from './gift';
import { planState, type PlanState } from './plan-state';

/** Artists: anyone with artworks or open commissions. Buyers never need a plan. */
const ARTIST: Prisma.UserWhereInput = {
  role: 'USER',
  isActive: true,
  OR: [{ commissionsOpen: true }, { artworks: { some: {} } }, { sellingPausedAt: { not: null } }],
};

const PLAN_LINK = '/studio/plan';

/** The artist subscription: what each artist owes, paying, cancelling, reminders and pausing. */
@Injectable()
export class PlansService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly pricing: PricingService,
    private readonly payments: PaymentsService,
    private readonly realtime: RealtimeService,
    private readonly freePlan: FreePlanService,
  ) {}

  async mine(user: AuthUser) {
    const [me, prices, compare, usage, history] = await Promise.all([
      this.prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { createdAt: true, plan: true, planPayments: LAST_PAYMENT } }),
      this.pricing.regular(),
      this.pricing.crossedOut(),
      this.freePlan.usage(user.id),
      this.prisma.planPayment.findMany({ where: { userId: user.id }, orderBy: { createdAt: 'desc' }, take: 24 }),
    ]);
    const state = planState(prices, me.plan, me.createdAt);
    return {
      ...state,
      gift: giftOf(prices, me.plan, me.planPayments[0]),
      monthlyCents: prices.monthlyCents,
      compareCents: compare.monthlyCents,
      graceDays: prices.graceDays,
      canPay: this.payable(state),
      freeArtworks: FREE_ARTWORKS,
      artworks: usage.artworks,
      hidden: state.status === 'BASIC' ? usage.hidden : 0,
      canChoose: state.status === 'BASIC' && usage.published > FREE_ARTWORKS && !me.plan?.keptAt,
      payments: history.map(({ id, amountCents, periodStart, periodEnd, createdAt }) => ({ id, amountCents, periodStart, periodEnd, createdAt })),
    };
  }

  /** On the free plan, so its limits count. */
  private async limited(db: Prisma.TransactionClient, userId: string): Promise<{ limited: boolean; price: string }> {
    const [me, prices] = await Promise.all([db.user.findUniqueOrThrow({ where: { id: userId }, select: { createdAt: true, plan: true } }), this.pricing.regular()]);
    return { limited: planState(prices, me.plan, me.createdAt).status === 'BASIC', price: formatMoney(prices.monthlyCents) };
  }

  /** Call in the transaction that adds an artwork. */
  async assertRoom(tx: Prisma.TransactionClient, userId: string): Promise<void> {
    const { limited, price } = await this.limited(tx, userId);
    if (limited) await this.freePlan.assertRoom(tx, userId, price);
  }

  async assertCanPublish(artwork: { artistId: string; hiddenByPlan: boolean }): Promise<void> {
    if (artwork.hiddenByPlan && (await this.limited(this.prisma, artwork.artistId)).limited) {
      throw new ForbiddenException(`This is not one of the ${FREE_ARTWORKS} artworks on your free plan. Pay for the artist plan to publish it.`);
    }
  }

  /** Which works stay while there is no paid plan. */
  async keep(user: AuthUser, artworkIds: string[]) {
    await this.prisma.$transaction(async (tx) => {
      if (!(await this.limited(tx, user.id)).limited) throw new BadRequestException('All your artworks are shown. There is nothing to choose.');
      await this.freePlan.choose(tx, user.id, artworkIds);
    });
    this.realtime.usersChanged([user.id], 'plan');
    return this.mine(user);
  }

  /** One month at a time, and only the next one: a payment can't run years ahead. */
  private payable(state: PlanState, now = Date.now()): boolean {
    if (state.status === 'GRACE' || state.status === 'BASIC') return true;
    return state.status === 'ACTIVE' && !!state.until && +state.until - now < 7 * 86_400_000;
  }

  async pay(user: AuthUser) {
    const me = await this.prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { createdAt: true, plan: true } });
    const prices = await this.pricing.regular();
    const now = new Date();
    const state = planState(prices, me.plan, me.createdAt, now);
    if (state.status === 'FREE') throw new BadRequestException('Your plan is free right now. There is nothing to pay.');
    if (!this.payable(state)) throw new ConflictException('Your plan is already paid for this month');

    // Paid on time or in the grace period: the billing date stays. From the free plan, a new month starts today.
    const start = state.status === 'ACTIVE' ? state.until! : state.status === 'GRACE' ? state.dueAt! : startOfDay(now);
    const keepsDate = state.status !== 'BASIC' && me.plan?.billingDay;
    const billingDay = keepsDate ? me.plan!.billingDay! : start.getUTCDate();
    const end = addMonths(start, 1, billingDay);

    const payment = await this.payments.charge({ amountCents: prices.monthlyCents, description: 'Tulio artist plan, 1 month', buyerId: user.id });
    try {
      await this.prisma.$transaction(async (tx) => {
        // Unique per start date, so pressing twice can't pay for the same month twice.
        await tx.planPayment.create({
          data: { userId: user.id, amountCents: prices.monthlyCents, periodStart: start, periodEnd: end, paymentRef: payment.ref },
        });
        const data = { paidUntil: end, billingDay, cancelledAt: null, reminded: null };
        await tx.artistPlan.upsert({ where: { userId: user.id }, update: data, create: { userId: user.id, ...data } });
        await tx.user.update({ where: { id: user.id }, data: { sellingPausedAt: null } });
        await this.freePlan.lift(tx, user.id);
      });
    } catch (err) {
      await this.payments.refund(payment.ref, prices.monthlyCents, 'plan payment not recorded');
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new ConflictException('This month is already paid');
      }
      throw err;
    }
    this.realtime.usersChanged([user.id], 'plan');
    return this.mine(user);
  }

  /** The plan runs to the end of the paid month; nothing is refunded. */
  async cancel(user: AuthUser) {
    await this.setCancelled(user, new Date());
    return this.mine(user);
  }

  async resume(user: AuthUser) {
    await this.setCancelled(user, null);
    return this.mine(user);
  }

  private async setCancelled(user: AuthUser, cancelledAt: Date | null) {
    const plan = await this.prisma.artistPlan.findUnique({ where: { userId: user.id } });
    if (!plan?.paidUntil || plan.paidUntil < new Date()) throw new BadRequestException('You have no paid plan to change');
    await this.prisma.artistPlan.update({ where: { userId: user.id }, data: { cancelledAt } });
  }

  /**
   * Moves every artist to and from the free plan's limits as their plan ends or starts, and sends each reminder
   * once. Run by the timed jobs and whenever staff change prices.
   */
  async sync(): Promise<number> {
    const prices = await this.pricing.regular();
    const now = new Date();
    // Free for everyone: only bring back whatever is still limited.
    if (planState(prices, null, new Date(0), now).status === 'FREE') {
      const back = await this.prisma.$transaction(async (tx) => {
        const users = await tx.user.updateManyAndReturn({ where: { sellingPausedAt: { not: null } }, data: { sellingPausedAt: null }, select: { id: true } });
        await tx.artwork.updateMany({ where: { hiddenByPlan: true }, data: { hiddenByPlan: false } });
        await tx.artistPlan.updateMany({ where: { keptAt: { not: null } }, data: { keptAt: null } });
        return users;
      });
      this.realtime.usersChanged(back.map((u) => u.id), 'plan');
      return back.length;
    }
    let changed = 0;
    let cursor: string | undefined;
    for (;;) {
      const page = await this.prisma.user.findMany({
        where: ARTIST,
        select: { id: true, createdAt: true, commissionsOpen: true, sellingPausedAt: true, plan: true },
        orderBy: { id: 'asc' },
        take: 500,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      });
      for (const u of page) {
        const state = planState(prices, u.plan, u.createdAt, now);
        if ((state.status === 'BASIC') !== !!u.sellingPausedAt && (await this.settle(u.id, prices, now))) {
          this.realtime.usersChanged([u.id], 'plan');
          changed++;
        }
        await this.remind(u, state, prices.monthlyCents, now);
      }
      if (page.length < 500) return changed;
      cursor = page[page.length - 1].id;
    }
  }

  /** Moves one artist between a paid (or free) time and the free plan's limits. False when someone just paid. */
  private settle(userId: string, prices: Pricing, now: Date): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      await this.freePlan.lock(tx, userId);
      const u = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { createdAt: true, sellingPausedAt: true, plan: true } });
      const basic = planState(prices, u.plan, u.createdAt, now).status === 'BASIC';
      if (basic === !!u.sellingPausedAt) return false;
      await tx.user.update({ where: { id: userId }, data: { sellingPausedAt: basic ? now : null } });
      if (!basic) await this.freePlan.lift(tx, userId);
      // They may have chosen in the minutes before this check.
      else if (!u.plan?.keptAt) await this.freePlan.apply(tx, userId);
      return true;
    });
  }

  private async remind(u: { id: string; commissionsOpen: boolean; plan: ArtistPlan | null }, state: PlanState, monthlyCents: number, now: Date) {
    const day = (d: Date) => d.toISOString().slice(0, 10);
    const soon = state.status === 'ACTIVE' && !state.cancelled && +state.until! - +now < 3 * 86_400_000;
    const key = state.status === 'BASIC' ? 'basic' : state.status === 'GRACE' ? 'grace' : soon ? 'soon' : null;
    if (!key) return;
    const mark = `${key}:${state.dueAt ? day(state.dueAt) : ''}`;
    if (mark === u.plan?.reminded) return;
    const price = formatMoney(monthlyCents);
    let text: string;
    if (key === 'basic') {
      const { hidden } = await this.freePlan.usage(u.id);
      // Nothing changes for someone who always was on the free plan.
      if (!hidden && !u.plan?.paidUntil && !u.commissionsOpen) return;
      text = hidden
        ? `You are on the free plan now. Choose the ${FREE_ARTWORKS} artworks that stay visible and for sale. For now your newest ${FREE_ARTWORKS} are shown and ${hidden} hidden.`
        : `You are on the free plan now: up to ${FREE_ARTWORKS} artworks, and no new commissions. Pay ${price} for a month to get everything back.`;
    } else if (key === 'grace') {
      text = `Your plan payment of ${price} is due. Pay before ${day(state.until!)} to keep all your artworks shown.`;
    } else {
      text = `Your plan renews on ${day(state.until!)}: ${price} for the next month.`;
    }
    await this.prisma.artistPlan.upsert({ where: { userId: u.id }, update: { reminded: mark }, create: { userId: u.id, reminded: mark } });
    await this.realtime.notify(u.id, { text, link: PLAN_LINK, topic: 'plan', push: 'orders' });
  }

  // ───────────── Staff ─────────────

  async adminList(q: { q?: string; page: number; limit: number }) {
    const where: Prisma.UserWhereInput = {
      AND: [
        // Anyone given free days too, even before their first artwork.
        { OR: [ARTIST, { role: 'USER', plan: { paidUntil: { gt: new Date() } } }] },
        q.q ? { OR: [{ username: { contains: q.q.replace(/^@/, ''), mode: 'insensitive' } }, { displayName: { contains: q.q, mode: 'insensitive' } }] } : {},
      ],
    };
    const [rows, total, prices] = await Promise.all([
      this.prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        ...skipTake(q.page, q.limit),
        select: { id: true, username: true, displayName: true, avatarUrl: true, createdAt: true, jobCredits: true, plan: true, planPayments: LAST_PAYMENT },
      }),
      this.prisma.user.count({ where }),
      this.pricing.regular(),
    ]);
    return paginate(
      rows.map(({ plan, planPayments, createdAt, ...u }) => ({ ...u, plan: { ...planState(prices, plan, createdAt), gift: giftOf(prices, plan, planPayments[0]) } })),
      total,
      q.page,
      q.limit,
    );
  }

  /** One member's plan, for their page in the admin panel. */
  async adminState(userId: string) {
    const [user, prices] = await Promise.all([
      this.prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { createdAt: true, plan: true, planPayments: LAST_PAYMENT } }),
      this.pricing.regular(),
    ]);
    return { ...planState(prices, user.plan, user.createdAt), gift: giftOf(prices, user.plan, user.planPayments[0]) };
  }

  /** Free time from staff, for example to make up for a problem. */
  async grantDays(userId: string, days: number) {
    const user = await this.prisma.user.findFirst({ where: { id: userId, role: 'USER' }, select: { username: true } });
    if (!user) throw new NotFoundException('Artist not found');
    const prices = await this.pricing.regular();
    if (prices.monthlyCents === 0) throw new BadRequestException('The artist plan costs nothing right now, so free days would be used up for nothing. Set its price first.');
    const paidUntil = await this.prisma.$transaction(async (tx) => {
      // Two gifts at once: the second is added after the first.
      await this.freePlan.lock(tx, userId);
      const plan = await tx.artistPlan.findUnique({ where: { userId } });
      const paidUntil = giftEnd(prices, plan?.paidUntil ?? null, days);
      const data = { paidUntil, billingDay: paidUntil.getUTCDate(), reminded: null };
      await tx.user.update({ where: { id: userId }, data: { sellingPausedAt: null } });
      await tx.artistPlan.upsert({ where: { userId }, update: data, create: { userId, ...data } });
      await this.freePlan.lift(tx, userId);
      return paidUntil;
    });
    await this.realtime.notify(userId, { text: `Tulio gave you ${days} free ${days === 1 ? 'day' : 'days'} on your plan, until ${paidUntil.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'Asia/Dhaka' })}.`, link: PLAN_LINK, topic: 'plan' });
    return { id: userId, name: `@${user.username}: ${days} free days`, paidUntil };
  }
}

const startOfDay = (d: Date) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
