import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';
import { isStaff, type AuthUser } from '../common/interfaces/auth-user.interface';
import { plainText } from '../common/utils/sanitize';
import { truncate } from '../common/utils/string';

const person = { select: { id: true, username: true, displayName: true, avatarUrl: true } } as const;

@Injectable()
export class ConversationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeService,
  ) {}

  /** Every commission has a private thread between buyer and artist. */
  createForCommission(commissionId: string, userIds: string[], tx: Prisma.TransactionClient = this.prisma) {
    return tx.conversation.create({
      data: { commissionId, participants: { create: userIds.map((userId) => ({ userId })) } },
    });
  }

  /** Narrates commission steps in the thread ("Mira sent a quote"). */
  async systemMessage(commissionId: string, body: string, tx: Prisma.TransactionClient = this.prisma) {
    const conv = await tx.conversation.findUnique({ where: { commissionId }, select: { id: true } });
    if (!conv) return;
    await tx.message.create({ data: { conversationId: conv.id, body, isSystem: true } });
    await tx.conversation.update({ where: { id: conv.id }, data: { lastMessageAt: new Date() } });
  }

  async list(user: AuthUser) {
    const parts = await this.prisma.conversationParticipant.findMany({
      where: { userId: user.id },
      orderBy: { conversation: { lastMessageAt: 'desc' } },
      take: 100,
      select: {
        lastReadAt: true,
        conversation: {
          select: {
            id: true,
            lastMessageAt: true,
            commission: { select: { id: true, number: true, title: true } },
            participants: { where: { userId: { not: user.id } }, select: { user: person } },
            messages: { orderBy: { createdAt: 'desc' }, take: 1, select: { body: true, isSystem: true, senderId: true, createdAt: true } },
          },
        },
      },
    });
    return parts.map(({ lastReadAt, conversation: c }) => ({
      id: c.id,
      lastMessageAt: c.lastMessageAt,
      commission: c.commission,
      with: c.participants.map((p) => ({ ...p.user, ...this.realtime.presence(p.user.id) })),
      lastMessage: c.messages[0] ? { ...c.messages[0], body: truncate(c.messages[0].body, 140) } : null,
      unread: !lastReadAt || c.lastMessageAt > lastReadAt,
    }));
  }

  private async assertParticipant(user: AuthUser, conversationId: string, allowStaff = false) {
    const part = await this.prisma.conversationParticipant.findUnique({
      where: { conversationId_userId: { conversationId, userId: user.id } },
    });
    if (!part && !(allowStaff && isStaff(user.role))) throw new NotFoundException('Conversation not found');
    return part;
  }

  /**
   * A page of messages. Reading marks the thread read (unless `markRead` is false, e.g. when the
   * tab is in the background) and sends a read receipt to the other participants.
   */
  async messages(user: AuthUser, conversationId: string, before?: string, markRead = true) {
    const part = await this.assertParticipant(user, conversationId, true);
    const conv = await this.prisma.conversation.findUniqueOrThrow({
      where: { id: conversationId },
      select: {
        id: true,
        lastMessageAt: true,
        commission: { select: { id: true, number: true, title: true } },
        participants: { select: { lastReadAt: true, user: person } },
      },
    });
    const rows = await this.prisma.message.findMany({
      where: { conversationId, ...(before ? { createdAt: { lt: new Date(before) } } : {}) },
      orderBy: { createdAt: 'desc' },
      take: 50,
      select: { id: true, body: true, isSystem: true, createdAt: true, sender: person },
    });
    if (part && markRead && !before && (!part.lastReadAt || part.lastReadAt < conv.lastMessageAt)) {
      const at = new Date();
      await this.prisma.conversationParticipant.update({
        where: { conversationId_userId: { conversationId, userId: user.id } },
        data: { lastReadAt: at },
      });
      const others = conv.participants.map((p) => p.user.id).filter((id) => id !== user.id);
      this.realtime.read(others, { conversationId, userId: user.id, at: at.toISOString() });
      this.realtime.usersChanged([user.id], 'messages');
    }
    const { lastMessageAt: _lastMessageAt, ...rest } = conv;
    return {
      ...rest,
      // Participants see how far the others have read (read receipts) and whether they're online.
      // Staff looking in from the admin side get neither.
      participants: conv.participants.map((p) => ({
        ...p.user,
        ...(part ? { lastReadAt: p.lastReadAt, ...this.realtime.presence(p.user.id) } : {}),
      })),
      messages: rows.reverse(),
      hasMore: rows.length === 50,
    };
  }

  async send(user: AuthUser, conversationId: string, body: string) {
    await this.assertParticipant(user, conversationId);
    const text = plainText(body);
    if (!text) throw new BadRequestException('Message cannot be empty');
    const message = await this.prisma.$transaction(async (tx) => {
      const m = await tx.message.create({
        data: { conversationId, senderId: user.id, body: text },
        select: { id: true, body: true, isSystem: true, createdAt: true, sender: person },
      });
      await tx.conversation.update({ where: { id: conversationId }, data: { lastMessageAt: m.createdAt } });
      await tx.conversationParticipant.update({
        where: { conversationId_userId: { conversationId, userId: user.id } },
        data: { lastReadAt: m.createdAt },
      });
      return m;
    });

    const conv = await this.prisma.conversation.findUniqueOrThrow({
      where: { id: conversationId },
      select: { commissionId: true, participants: { select: { userId: true } } },
    });
    const others = conv.participants.map((p) => p.userId).filter((id) => id !== user.id);
    const link = conv.commissionId ? `/commissions/${conv.commissionId}` : `/messages/${conversationId}`;
    // Messages get a toast but not a stored notification; the Messages badge already tracks them.
    this.realtime.usersChanged([...others, user.id], 'messages');
    this.realtime.toast(others, { text: `${user.displayName}: ${truncate(text, 80)}`, link, topic: 'messages' });
    return message;
  }

  /** Opens (or reuses) a direct thread with another member, from the profile's Message button. */
  async startDirect(user: AuthUser, username: string) {
    const other = await this.prisma.user.findFirst({ where: { username: username.toLowerCase(), isActive: true } });
    if (!other) throw new NotFoundException('User not found');
    if (other.id === user.id) throw new BadRequestException("You can't message yourself");
    const existing = await this.prisma.conversation.findFirst({
      where: {
        commissionId: null,
        AND: [{ participants: { some: { userId: user.id } } }, { participants: { some: { userId: other.id } } }],
      },
      select: { id: true },
    });
    if (existing) return existing;
    return this.prisma.conversation.create({
      data: { participants: { create: [{ userId: user.id }, { userId: other.id }] } },
      select: { id: true },
    });
  }
}
