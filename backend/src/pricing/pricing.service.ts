import { BadRequestException, Injectable } from '@nestjs/common';
import type { Pricing } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { NO_CHARGES, chargesOf, isFreePeriod } from './free-period';
import type { UpdatePricingDto } from './pricing.dto';

/** The one-row table of prices, fees and deadlines. Read on every checkout, so cached briefly. */
@Injectable()
export class PricingService {
  private cache?: { value: Pricing; at: number };

  constructor(private readonly prisma: PrismaService) {}

  /** What counts at this moment: in the free period every charge is 0. Use this to charge anyone. */
  async get(): Promise<Pricing> {
    const set = await this.regular();
    return isFreePeriod(set) ? { ...set, ...NO_CHARGES } : set;
  }

  /** The prices as staff set them, whether or not a free period is running. */
  async regular(): Promise<Pricing> {
    if (this.cache && Date.now() - this.cache.at < 30_000) return this.cache.value;
    const value = await this.prisma.pricing.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });
    this.cache = { value, at: Date.now() };
    return value;
  }

  /** What the website shows: what things cost now, and in `regular` what they cost outside the free period. */
  async publicPrices() {
    const set = await this.regular();
    const { id: _id, monthlyFrom: _from, updatedAt: _at, ...prices } = await this.get();
    return { ...prices, isFree: isFreePeriod(set), regular: chargesOf(set) };
  }

  /** For the admin panel: the prices themselves, ready to edit. */
  async adminPrices() {
    const { id: _id, monthlyFrom: _from, updatedAt: _at, ...prices } = await this.regular();
    return { ...prices, isFree: isFreePeriod(prices) };
  }

  async update(dto: UpdatePricingDto) {
    const before = await this.prisma.pricing.findUniqueOrThrow({ where: { id: 1 } });
    const period = {
      freeFrom: dto.freeFrom === undefined ? before.freeFrom : dto.freeFrom && new Date(dto.freeFrom),
      freeUntil: dto.freeUntil === undefined ? before.freeUntil : dto.freeUntil && new Date(dto.freeUntil),
    };
    if (!period.freeFrom !== !period.freeUntil) throw new BadRequestException('Set both the start and the end of the free period, or neither');
    if (period.freeFrom && period.freeUntil && period.freeFrom >= period.freeUntil) throw new BadRequestException('The free period must end after it starts');
    // Going from free to paid starts the clock now: nobody owes for the free time before.
    const nowPaid = dto.monthlyCents !== undefined && dto.monthlyCents > 0 && before.monthlyCents === 0;
    const value = await this.prisma.pricing.update({
      where: { id: 1 },
      data: {
        ...dto,
        ...period,
        ...(nowPaid ? { monthlyFrom: new Date() } : {}),
      },
    });
    this.cache = { value, at: Date.now() };
    return value;
  }
}
