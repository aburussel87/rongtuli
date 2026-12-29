import { Injectable } from '@nestjs/common';
import type { ExperienceKind, Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';

/** The website and the app name these in `learn.json`: change both. */
export const POINTS: Record<ExperienceKind, number> = { FINISHED: 100, ON_TIME: 25, INCOMPLETE: -50 };

export interface Experience {
  /** Never below zero. */
  points: number;
  /** Commissions and jobs finished. */
  finished: number;
}

/** What artists earn by finishing jobs and commissions, and lose by not finishing them. */
@Injectable()
export class ExperienceService {
  constructor(private readonly prisma: PrismaService) {}

  /** Each kind counts once per commission, however often it is recorded. */
  async record(tx: Prisma.TransactionClient, c: { id: string; artistId: string | null }, ...kinds: ExperienceKind[]) {
    if (!c.artistId || !kinds.length) return;
    await tx.experienceEntry.createMany({ data: kinds.map((kind) => ({ userId: c.artistId!, commissionId: c.id, kind, points: POINTS[kind] })), skipDuplicates: true });
  }

  async of(userId: string): Promise<Experience> {
    return (await this.ofMany([userId])).get(userId)!;
  }

  async ofMany(userIds: string[]): Promise<Map<string, Experience>> {
    const rows = await this.prisma.experienceEntry.groupBy({ by: ['userId', 'kind'], where: { userId: { in: userIds } }, _sum: { points: true }, _count: true });
    return new Map(
      userIds.map((id) => {
        const mine = rows.filter((r) => r.userId === id);
        return [id, { points: Math.max(0, mine.reduce((sum, r) => sum + (r._sum.points ?? 0), 0)), finished: mine.find((r) => r.kind === 'FINISHED')?._count ?? 0 }];
      }),
    );
  }
}
