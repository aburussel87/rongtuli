import { Injectable } from '@nestjs/common';
import type { SiteSettings } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import type { UpdateSettingsDto } from './dto/settings.dto';

/** The one-row settings table. Read often (every checkout), so cached briefly in memory. */
@Injectable()
export class SettingsService {
  private cache?: { value: SiteSettings; at: number };

  constructor(private readonly prisma: PrismaService) {}

  async get(): Promise<SiteSettings> {
    if (this.cache && Date.now() - this.cache.at < 30_000) return this.cache.value;
    const value = await this.prisma.siteSettings.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });
    this.cache = { value, at: Date.now() };
    return value;
  }

  async publicSettings() {
    const s = await this.get();
    return {
      platformFeePercent: s.platformFeePercent,
      commissionFeePercent: s.commissionFeePercent,
      payoutDelayDays: s.payoutDelayDays,
      announcement: s.announcement,
    };
  }

  async update(dto: UpdateSettingsDto) {
    const value = await this.prisma.siteSettings.upsert({
      where: { id: 1 },
      update: { ...dto, announcement: dto.announcement === undefined ? undefined : dto.announcement || null },
      create: { id: 1, ...dto },
    });
    this.cache = { value, at: Date.now() };
    return { ...value, name: 'Site settings' };
  }
}
