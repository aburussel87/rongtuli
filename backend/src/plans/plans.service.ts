import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { AuthUser } from '../common/interfaces/auth-user.interface';
import { formatMoney } from '../common/utils/money';
import { paginate, skipTake } from '../common/utils/pagination';
import { PrismaService } from '../database/prisma.service';
import { PaymentsService } from '../payments/payments.service';
import { PricingService } from '../pricing/pricing.service';
import { RealtimeService } from '../realtime/realtime.service';
import { addMonths } from './add-months';
import { planState, type PlanState } from './plan-state';

/** Members who sell: something listed for sale, or commissions open. Buyers never need a plan. */
const SELLER: Prisma.UserWhereInput = {
  role: 'USER',
  isActive: true,
  OR: [{ commissionsOpen: true }, { artworks: { some: { listings: { some: { isActive: true } } } } }, { sellingPausedAt: { not: null } }],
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
  ) {}

  async mine(user: AuthUser) {
    const [me, prices, history] = await Promise.all([
      this.prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { createdAt: true, plan: true } }),
      this.pricing.regular(),
      this.prisma.planPayment.findMany({ where: { userId: user.id }, orderBy: { createdAt: 'desc' }, take: 24 }),
    ]);
    const state = planState(prices, me.plan, me.createdAt);
    return {
      ...state,
      monthlyCents: prices.monthlyCents,
      graceDays: prices.graceDays,
      canPay: this.payable(state),
      payments: history.map(({ id, amountCents, periodStart, periodEnd, createdAt }) => ({ id, amountCents, periodStart, periodEnd, createdAt })),
    };
  }

  /** Uploading needs a paid plan, or a time when the plan is free. */
  async assertCanUpload(user: AuthUser) {
    const [me, prices] = await Promise.all([
      this.prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { createdAt: true, plan: true } }),
      this.pricing.regular(),
    ]);
    if (planState(prices, me.plan, me.createdAt).status === 'PAUSED') {
      throw new ForbiddenException(`Pay for your artist plan (${formatMoney(prices.monthlyCents)} a month) to upload art.`);
    }
  }

  /** One month at a time, and only the next one: a payment can't run years ahead. */
  private payable(state: PlanState, now = Date.now()): boolean {
    if (state.status === 'GRACE' || state.status === 'PAUSED') return true;
    return state.status === 'ACTIVE' && !!state.until && +state.until - now < 7 * 86_400_000;
  }

  async pay(user: AuthUser) {
    const me = await this.prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { createdAt: true, plan: true } });
    const prices = await this.pricing.regular();
    const now = new Date();
    const state = planState(prices, me.plan, me.createdAt, now);
    if (state.status === 'FREE') throw new BadRequestException('Your plan is free right now. There is nothing to pay.');
    if (!this.payable(state)) throw new ConflictException('Your plan is already paid for this month');

    // Paid on time or in the grace period: the billing date stays. After a pause, a new month starts today.
    const start = state.status === 'ACTIVE' ? state.until! : state.status === 'GRACE' ? state.dueAt! : startOfDay(now);
    const keepsDate = state.status !== 'PAUSED' && me.plan?.billingDay;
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
   * Brings every seller's "selling paused" mark in line with their plan, and sends each reminder
   * once. Run by the timed jobs and whenever staff change prices.
   */
  async sync(): Promise<number> {
    const prices = await this.pricing.regular();
    const now = new Date();
    // Free for everyone: only bring back whoever is still paused.
    if (planState(prices, null, new Date(0), now).status === 'FREE') {
      const back = await this.prisma.user.updateManyAndReturn({ where: { sellingPausedAt: { not: null } }, data: { sellingPausedAt: null }, select: { id: true } });
      this.realtime.usersChanged(back.map((u) => u.id), 'plan');
      return back.length;
    }
    let changed = 0;
    let cursor: string | undefined;
    for (;;) {
      const page = await this.prisma.user.findMany({
        where: SELLER,
        select: { id: true, createdAt: true, sellingPausedAt: true, plan: true },
        orderBy: { id: 'asc' },
        take: 500,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      });
      for (const u of page) {
        const state = planState(prices, u.plan, u.createdAt, now);
        const paused = state.status === 'PAUSED';
        if (paused !== !!u.sellingPausedAt) {
          await this.prisma.user.update({ where: { id: u.id }, data: { sellingPausedAt: paused ? now : null } });
          this.realtime.usersChanged([u.id], 'plan');
          changed++;
        }
        await this.remind(u.id, u.plan?.reminded ?? null, state, prices.monthlyCents, now);
      }
      if (page.length < 500) return changed;
      cursor = page[page.length - 1].id;
    }
  }

  private async remind(userId: string, last: string | null, state: PlanState, monthlyCents: number, now: Date) {
    const day = (d: Date) => d.toISOString().slice(0, 10);
    const soon = state.status === 'ACTIVE' && !state.cancelled && +state.until! - +now < 3 * 86_400_000;
    const [key, text] =
      state.status === 'PAUSED'
        ? ['paused', 'Your plan is not paid. Works for sale are hidden, new orders are paused and you can’t upload. Pay to bring everything back.']
        : state.status === 'GRACE'
          ? ['grace', `Your plan payment of ${formatMoney(monthlyCents)} is due. Pay before ${day(state.until!)} to keep selling.`]
          : soon
            ? ['soon', `Your plan renews on ${day(state.until!)}: ${formatMoney(monthlyCents)} for the next month.`]
            : [null, ''];
    if (!key) return;
    const mark = `${key}:${state.dueAt ? day(state.dueAt) : ''}`;
    if (mark === last) return;
    await this.prisma.artistPlan.upsert({ where: { userId }, update: { reminded: mark }, create: { userId, reminded: mark } });
    await this.realtime.notify(userId, { text, link: PLAN_LINK, topic: 'plan', push: 'orders' });
  }

  // ───────────── Staff ─────────────

  async adminList(q: { q?: string; page: number; limit: number }) {
    const where: Prisma.UserWhereInput = {
      AND: [
        SELLER,
        q.q ? { OR: [{ username: { contains: q.q.replace(/^@/, ''), mode: 'insensitive' } }, { displayName: { contains: q.q, mode: 'insensitive' } }] } : {},
      ],
    };
    const [rows, total, prices] = await Promise.all([
      this.prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        ...skipTake(q.page, q.limit),
        select: { id: true, username: true, displayName: true, avatarUrl: true, createdAt: true, jobCredits: true, plan: true },
      }),
      this.prisma.user.count({ where }),
      this.pricing.regular(),
    ]);
    return paginate(
      rows.map(({ plan, createdAt, ...u }) => ({ ...u, plan: planState(prices, plan, createdAt) })),
      total,
      q.page,
      q.limit,
    );
  }

  /** Free time from staff, for example to make up for a problem. */
  async grantDays(userId: string, days: number) {
    const user = await this.prisma.user.findFirst({ where: { id: userId, role: 'USER' }, include: { plan: true } });
    if (!user) throw new NotFoundException('Artist not found');
    const from = Math.max(Date.now(), +(user.plan?.paidUntil ?? 0));
    const paidUntil = new Date(from + days * 86_400_000);
    const data = { paidUntil, billingDay: paidUntil.getUTCDate(), reminded: null };
    await this.prisma.artistPlan.upsert({ where: { userId }, update: data, create: { userId, ...data } });
    await this.prisma.user.update({ where: { id: userId }, data: { sellingPausedAt: null } });
    await this.realtime.notify(userId, { text: `Tulio gave you ${days} free ${days === 1 ? 'day' : 'days'} on your plan.`, link: PLAN_LINK, topic: 'plan' });
    return { id: userId, name: `@${user.username}: ${days} free days`, paidUntil };
  }
}

const startOfDay = (d: Date) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
