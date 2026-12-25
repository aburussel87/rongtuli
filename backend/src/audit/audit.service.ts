import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { paginate, skipTake } from '../common/utils/pagination';
import { truncate } from '../common/utils/string';
import type { Topic } from '../realtime/realtime.types';
import type { AuditQueryDto } from './dto/audit-query.dto';

export interface AuditEntry {
  userId?: string;
  username: string;
  action: string;
  entityType: string;
  entityId?: string;
  summary: string;
  ip?: string;
}

/** Entity types → the staff-panel topic that should refresh after a write. */
export const ENTITY_TOPICS: Record<string, Topic> = {
  User: 'users',
  AdminUser: 'staff',
  Artwork: 'artworks',
  Comment: 'artworks',
  Review: 'artworks',
  Report: 'reports',
  Dispute: 'disputes',
  Order: 'orders',
  Commission: 'commissions',
  Payout: 'payouts',
  DiscountCode: 'discounts',
  Settings: 'settings',
  Pricing: 'settings',
  CreditPack: 'settings',
  Credits: 'plan',
  Plan: 'plan',
  Promotion: 'promotions',
  Job: 'jobs',
};

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  /** Fire-and-forget: a logging failure must never break the request that triggered it. */
  record(entry: AuditEntry): void {
    this.prisma.activityLog
      .create({
        data: {
          ...entry,
          username: truncate(entry.username, 30),
          summary: truncate(entry.summary, 300),
          entityId: entry.entityId?.slice(0, 64),
        },
      })
      .catch((err: Error) => this.logger.error(`audit write failed: ${err.message}`));
  }

  /** Human label for a record, looked up before a delete so the log can still name it. */
  async labelFor(entityType: string, id: string): Promise<string | undefined> {
    try {
      switch (entityType) {
        case 'User':
        case 'AdminUser': {
          const u = await this.prisma.user.findUnique({ where: { id }, select: { username: true } });
          return u?.username;
        }
        case 'Artwork': {
          const a = await this.prisma.artwork.findUnique({ where: { id }, select: { title: true } });
          return a?.title;
        }
        case 'Comment': {
          const c = await this.prisma.comment.findUnique({ where: { id }, select: { body: true } });
          return c ? truncate(c.body, 60) : undefined;
        }
        case 'DiscountCode': {
          const d = await this.prisma.discountCode.findUnique({ where: { id }, select: { code: true } });
          return d?.code;
        }
        default:
          return undefined;
      }
    } catch {
      return undefined;
    }
  }

  async list(q: AuditQueryDto) {
    const where = {
      ...(q.userId ? { userId: q.userId } : {}),
      ...(q.entityType ? { entityType: q.entityType } : {}),
      ...(q.action ? { action: q.action } : {}),
      ...(q.q ? { summary: { contains: q.q, mode: 'insensitive' as const } } : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.activityLog.findMany({ where, orderBy: { createdAt: 'desc' }, ...skipTake(q.page, q.limit) }),
      this.prisma.activityLog.count({ where }),
    ]);
    return paginate(rows, total, q.page, q.limit);
  }
}
