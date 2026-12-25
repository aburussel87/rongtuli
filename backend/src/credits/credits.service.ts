import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { AuthUser } from '../common/interfaces/auth-user.interface';
import { PrismaService } from '../database/prisma.service';
import { PricingService } from '../pricing/pricing.service';
import { PaymentsService } from '../payments/payments.service';
import { RealtimeService } from '../realtime/realtime.service';
import type { CreditPackDto, UpdateCreditPackDto } from './credits.dto';

/**
 * Credits for applying to jobs: packs, balances and the ledger. The balance on the user and the
 * ledger row always change in the same transaction.
 */
@Injectable()
export class CreditsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly payments: PaymentsService,
    private readonly pricing: PricingService,
    private readonly realtime: RealtimeService,
  ) {}

  async mine(user: AuthUser) {
    const [me, packs, entries] = await Promise.all([
      this.prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { jobCredits: true } }),
      this.packsOnSale(),
      this.prisma.creditEntry.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: 'desc' },
        take: 30,
        select: { id: true, delta: true, reason: true, amountCents: true, note: true, createdAt: true, job: { select: { id: true, title: true } } },
      }),
    ]);
    return { balance: me.jobCredits, packs, entries };
  }

  /** `clientId` is made by the browser per purchase, so a double click or a retry never buys twice. */
  async buy(user: AuthUser, packId: string, clientId: string) {
    if (await this.prisma.creditEntry.findFirst({ where: { clientId, userId: user.id } })) return this.mine(user);
    if (!(await this.pricing.get()).creditsPerApplication) throw new BadRequestException('Applying is free right now, so you don’t need credits');
    const pack = await this.prisma.creditPack.findFirst({ where: { id: packId, isActive: true } });
    if (!pack) throw new NotFoundException('This pack is no longer sold');
    const amountCents = packPrice(pack);
    const payment = amountCents ? await this.payments.charge({ amountCents, description: `${pack.credits} job credits`, buyerId: user.id }) : null;
    try {
      await this.prisma.$transaction((tx) =>
        this.change(tx, user.id, pack.credits, { reason: 'PURCHASE', packId, clientId, amountCents, paymentRef: payment?.ref }),
      );
    } catch (err) {
      if (payment) await this.payments.refund(payment.ref, amountCents, 'credits not recorded');
      // The same purchase arrived twice at once; the first one counts.
      if (!(err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002')) throw err;
    }
    this.realtime.usersChanged([user.id], 'plan');
    return this.mine(user);
  }

  /** For artists: what each pack costs now, and in `compareCents` the price to cross out (0: none). */
  private async packsOnSale() {
    const packs = await this.packs();
    return packs
      .filter((p) => p.isActive)
      .map((p) => ({ id: p.id, credits: p.credits, priceCents: packPrice(p), compareCents: Math.max(p.compareCents, p.isFree ? p.priceCents : 0) }));
  }

  /** Takes credits for an application, inside its transaction. */
  async spend(tx: Prisma.TransactionClient, userId: string, credits: number, jobId: string) {
    if (credits > 0) await this.change(tx, userId, -credits, { reason: 'APPLICATION', jobId });
  }

  /** Gives credits back when Tulio removes a job. */
  async giveBack(tx: Prisma.TransactionClient, userId: string, credits: number, jobId: string, note: string) {
    if (credits > 0) await this.change(tx, userId, credits, { reason: 'RETURN', jobId, note });
  }

  private async change(
    tx: Prisma.TransactionClient,
    userId: string,
    delta: number,
    entry: Omit<Prisma.CreditEntryUncheckedCreateInput, 'userId' | 'delta'>,
  ) {
    // Conditional, so two applications at once can't spend the same credit.
    const res = await tx.user.updateMany({
      where: { id: userId, ...(delta < 0 ? { jobCredits: { gte: -delta } } : {}) },
      data: { jobCredits: { increment: delta } },
    });
    if (res.count !== 1) throw new BadRequestException('You don’t have enough credits. Get a pack in your studio.');
    await tx.creditEntry.create({ data: { userId, delta, ...entry } });
  }

  // ───────────── Staff ─────────────

  packs() {
    return this.prisma.creditPack.findMany({
      orderBy: { credits: 'asc' },
      select: { id: true, credits: true, priceCents: true, isFree: true, compareCents: true, isActive: true },
    });
  }

  private async packsChanged() {
    this.realtime.pricesChanged(await this.pricing.publicPrices());
  }

  async createPack(dto: CreditPackDto) {
    if ((await this.prisma.creditPack.count({ where: { isActive: true } })) >= 8) throw new ConflictException('At most 8 packs can be on sale');
    assertCompare(dto.priceCents, dto.compareCents);
    const pack = await this.prisma.creditPack.create({ data: dto });
    await this.packsChanged();
    return { ...pack, name: `${pack.credits} credits` };
  }

  async updatePack(id: string, dto: UpdateCreditPackDto) {
    const before = await this.prisma.creditPack.findUnique({ where: { id } });
    if (!before) throw new NotFoundException('Pack not found');
    assertCompare(dto.priceCents ?? before.priceCents, dto.compareCents ?? before.compareCents);
    const pack = await this.prisma.creditPack.update({ where: { id }, data: dto });
    await this.packsChanged();
    return { ...pack, name: `${pack.credits} credits` };
  }

  /** Past purchases keep their own record of the price, so a pack can simply go. */
  async deletePack(id: string) {
    const pack = await this.prisma.creditPack.delete({ where: { id } });
    await this.packsChanged();
    return { id, name: `${pack.credits} credits`, deleted: true };
  }

  async grant(userId: string, credits: number, note?: string) {
    const user = await this.prisma.user.findFirst({ where: { id: userId, role: 'USER' }, select: { username: true } });
    if (!user) throw new NotFoundException('Artist not found');
    await this.prisma.$transaction((tx) => this.change(tx, userId, credits, { reason: 'GRANT', note }));
    await this.realtime.notify(userId, { text: `Tulio gave you ${credits} job ${credits === 1 ? 'credit' : 'credits'}.`, link: '/studio/plan', topic: 'plan' });
    return { id: userId, name: `@${user.username}: ${credits} credits` };
  }
}

const packPrice = (p: { priceCents: number; isFree: boolean }) => (p.isFree ? 0 : p.priceCents);

function assertCompare(priceCents: number, compareCents = 0) {
  if (compareCents > 0 && compareCents <= priceCents) throw new BadRequestException('The compare price must be higher than the price');
}
