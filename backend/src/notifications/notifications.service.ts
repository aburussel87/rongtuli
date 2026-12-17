import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { paginate, skipTake } from '../common/utils/pagination';
import type { PaginationQueryDto } from '../common/dto/pagination-query.dto';

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(userId: string, q: PaginationQueryDto) {
    const where = { userId };
    const [rows, total] = await Promise.all([
      this.prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        ...skipTake(q.page, q.limit),
        select: { id: true, text: true, link: true, readAt: true, createdAt: true },
      }),
      this.prisma.notification.count({ where }),
    ]);
    return paginate(rows, total, q.page, q.limit);
  }

  /** Badge counts for the header: unread notifications and unread conversations. */
  async counts(userId: string) {
    const [notifications, conversations] = await Promise.all([
      this.prisma.notification.count({ where: { userId, readAt: null } }),
      this.prisma.conversationParticipant.findMany({
        where: { userId },
        select: { lastReadAt: true, conversation: { select: { lastMessageAt: true } } },
      }),
    ]);
    const unreadMessages = conversations.filter(
      (c) => !c.lastReadAt || c.conversation.lastMessageAt > c.lastReadAt,
    ).length;
    const cart = await this.prisma.cartItem.count({ where: { userId } });
    return { notifications, messages: unreadMessages, cart };
  }

  async markRead(userId: string, id?: string) {
    await this.prisma.notification.updateMany({
      where: { userId, readAt: null, ...(id ? { id } : {}) },
      data: { readAt: new Date() },
    });
    return { ok: true };
  }
}
