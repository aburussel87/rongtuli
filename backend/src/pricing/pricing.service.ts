import { BadRequestException, Injectable } from '@nestjs/common';
import type { Pricing } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { CHARGE_KEYS, NO_CHARGES, chargesOf, compareOf, crossedOut, eachCharge, withFree, type Charges } from './charges';
import { isFreePeriod } from './free-period';
import { FREE_ARTWORKS } from './free-plan';
import type { UpdatePricingDto } from './pricing.dto';

/** The one-row table of prices, fees and deadlines. Read on every checkout, so cached briefly. */
@Injectable()
export class PricingService {
  private cache?: { value: Pricing; at: number };

  constructor(private readonly prisma: PrismaService) {}

  /** What counts at this moment: in the free period every charge is 0. Use this to charge anyone. */
  async get(): Promise<Pricing> {
    const usual = await this.regular();
    return isFreePeriod(usual) ? { ...usual, ...NO_CHARGES } : usual;
  }

  /** What things cost outside the free period. What staff set free on its own is 0 here too. */
  async regular(): Promise<Pricing> {
    return withFree(await this.stored());
  }

  /** Higher prices to show crossed out beside the real ones. 0: none. */
  async crossedOut(): Promise<Charges> {
    return crossedOut(await this.stored());
  }

  /** What the website shows: what things cost now, in `regular` outside the free period, and in `compare` crossed out. */
  async publicPrices() {
    const usual = await this.regular();
    return { ...shown(await this.get()), isFree: isFreePeriod(usual), regular: chargesOf(usual), compare: await this.crossedOut(), freeArtworks: FREE_ARTWORKS };
  }

  /** For the admin panel: everything as it was set, ready to edit. */
  async adminPrices() {
    const set = await this.stored();
    return { ...shown(set), isFree: isFreePeriod(set), free: eachCharge((k) => set.freeCharges.includes(k)), compare: compareOf(set) };
  }

  async update({ free, compare, freeFrom, freeUntil, ...prices }: UpdatePricingDto) {
    const value = await this.prisma.$transaction(async (tx) => {
      // Two people saving at once: each only changes their own fields.
      await tx.$queryRaw`SELECT 1 FROM "pricing" WHERE "id" = 1 FOR UPDATE`;
      const before = await tx.pricing.findUniqueOrThrow({ where: { id: 1 } });
      const period = {
        freeFrom: freeFrom === undefined ? before.freeFrom : freeFrom && new Date(freeFrom),
        freeUntil: freeUntil === undefined ? before.freeUntil : freeUntil && new Date(freeUntil),
      };
      if (!period.freeFrom !== !period.freeUntil) throw new BadRequestException('Set both the start and the end of the free period, or neither');
      if (period.freeFrom && period.freeUntil && period.freeFrom >= period.freeUntil) throw new BadRequestException('The free period must end after it starts');

      const after = { ...before, ...given(prices) };
      const comparing = { ...compareOf(before), ...given(compare) };
      const wrong = CHARGE_KEYS.find((k) => comparing[k] > 0 && comparing[k] <= after[k]);
      if (wrong) throw new BadRequestException(`A compare price must be higher than the price (${wrong})`);
      const freeCharges = CHARGE_KEYS.filter((k) => free?.[k] ?? before.freeCharges.includes(k));

      // Going from free to paid starts the clock now: nobody owes for the free time before.
      const nowPaid = withFree(before).monthlyCents === 0 && withFree({ ...after, freeCharges }).monthlyCents > 0;
      return tx.pricing.update({
        where: { id: 1 },
        data: { ...given(prices), ...period, freeCharges, comparePrices: comparing, ...(nowPaid ? { monthlyFrom: new Date() } : {}) },
      });
    });
    this.cache = { value, at: Date.now() };
    return value;
  }

  /** The row as staff set it. */
  private async stored(): Promise<Pricing> {
    if (this.cache && Date.now() - this.cache.at < 30_000) return this.cache.value;
    const value = await this.prisma.pricing.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });
    this.cache = { value, at: Date.now() };
    return value;
  }
}

/** Leaves out what is only for the server. */
const shown = ({ id: _id, monthlyFrom: _from, updatedAt: _at, freeCharges: _free, comparePrices: _compare, ...prices }: Pricing) => prices;

/** Only the fields a request filled in. */
const given = <T extends object>(o: T | undefined) => Object.fromEntries(Object.entries(o ?? {}).filter(([, v]) => v !== undefined && v !== null)) as { [K in keyof T]?: NonNullable<T[K]> };
