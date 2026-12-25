import { Injectable } from '@nestjs/common';
import type { Pricing } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { launchPeriodEnd } from './launch';
import type { UpdatePricingDto } from './pricing.dto';

/** The one-row table of prices, fees and deadlines. Read on every checkout, so cached briefly. */
@Injectable()
export class PricingService {
  private cache?: { value: Pricing; at: number };

  constructor(private readonly prisma: PrismaService) {}

  async get(): Promise<Pricing> {
    if (this.cache && Date.now() - this.cache.at < 30_000) return this.cache.value;
    const value = await this.prisma.pricing.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });
    this.cache = { value, at: Date.now() };
    return value;
  }

  /** What the website shows: everything here is meant to be public. */
  async publicPrices() {
    const { id: _id, monthlyFrom: _from, updatedAt: _at, ...prices } = await this.get();
    return { ...prices, freeUntil: launchPeriodEnd(prices) };
  }

  async update(dto: UpdatePricingDto) {
    const before = await this.prisma.pricing.findUniqueOrThrow({ where: { id: 1 } });
    // Going from free to paid starts the clock now: nobody owes for the free time before.
    const nowPaid = dto.monthlyCents !== undefined && dto.monthlyCents > 0 && before.monthlyCents === 0;
    const value = await this.prisma.pricing.update({
      where: { id: 1 },
      data: {
        ...dto,
        launchedAt: dto.launchedAt === undefined ? undefined : dto.launchedAt && new Date(dto.launchedAt),
        ...(nowPaid ? { monthlyFrom: new Date() } : {}),
      },
    });
    this.cache = { value, at: Date.now() };
    return value;
  }
}
