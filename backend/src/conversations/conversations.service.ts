import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { PushService } from '../push/push.service';
import { RealtimeService } from '../realtime/realtime.service';
import { SearchService } from '../search/search.service';
import { PUBLIC_MEMBER, isStaff, type AuthUser } from '../common/interfaces/auth-user.interface';
import { plainText } from '../common/utils/sanitize';
import { truncate } from '../common/utils/string';
import { TtlCache } from '../common/utils/ttl-cache';
import { ChatLibraryService, type LibraryKind } from './chat-library.service';
import { MessageFilesService } from './message-files.service';
import { messageSelect, personSelect, previewSelect, previewText, toMessage } from './message-view';
import { rank, tokens, type Ties } from './people-search';
import { unreadByConversation } from './unread';

/** How long after sending a message its text can still be changed. */
const EDIT_WINDOW_MS = 15 * 60_000;

const MAX_PEOPLE = 8;
const FOUND_PERSON = { id: true, username: true, displayName: true, avatarUrl: true, lastLoginAt: true, _count: { select: { followers: true } } } as const;
const NO_TIES: Ties = { chattedAt: new Map(), following: new Set(), followers: new Set() };
/** Open accounts that aren't suspended. */
const reachable = (): Prisma.UserWhereInput => ({ ...PUBLIC_MEMBER, OR: [{ suspendedUntil: null }, { suspendedUntil: { lt: new Date() } }] });

@Injectable()
export class ConversationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeService,
    private readonly push: PushService,
    private readonly search: SearchService,
    private readonly files: MessageFilesService,
    private readonly shared: ChatLibraryService,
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
    const [parts, unread] = await Promise.all([this.inbox(user.id), unreadByConversation(this.prisma, user.id)]);
    return parts.map(({ conversation: c }) => ({
      id: c.id,
      lastMessageAt: c.lastMessageAt,
      commission: c.commission,
      with: c.participants.map((p) => ({ ...p.user, lastReadAt: p.lastReadAt, lastDeliveredAt: p.lastDeliveredAt, ...this.realtime.presence(p.user.id) })),
      lastMessage: c.messages[0] ? toLastMessage(c.messages[0]) : null,
      unread: unread.has(c.id),
      unreadCount: unread.get(c.id) ?? 0,
    }));
  }

  private inbox(userId: string) {
    return this.prisma.conversationParticipant.findMany({
      where: { userId },
      orderBy: { conversation: { lastMessageAt: 'desc' } },
      take: 100,
      select: {
        conversation: {
          select: {
            id: true,
            lastMessageAt: true,
            commission: { select: { id: true, number: true, title: true } },
            participants: { where: { userId: { not: userId } }, select: { lastReadAt: true, lastDeliveredAt: true, user: personSelect } },
            messages: { orderBy: { createdAt: 'desc' }, take: 1, select: { id: true, ...previewSelect, isSystem: true, senderId: true, createdAt: true } },
          },
        },
      },
    });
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
        participants: { select: { lastReadAt: true, lastDeliveredAt: true, user: personSelect } },
      },
    });
    const rows = await this.prisma.message.findMany({
      where: { conversationId, ...(before ? { createdAt: { lt: new Date(before) } } : {}) },
      orderBy: { createdAt: 'desc' },
      take: 50,
      select: messageSelect,
    });
    if (part && markRead && !before && (!part.lastReadAt || part.lastReadAt < conv.lastMessageAt)) {
      await this.recordRead(user.id, conversationId, conv.participants.map((p) => p.user.id));
    }
    const { lastMessageAt: _lastMessageAt, ...rest } = conv;
    return {
      ...rest,
      // Participants see how far the others have read (read receipts) and whether they're online.
      // Staff looking in from the admin side get neither.
      participants: conv.participants.map((p) => ({
        ...p.user,
        ...(part ? { lastReadAt: p.lastReadAt, lastDeliveredAt: p.lastDeliveredAt, ...this.realtime.presence(p.user.id) } : {}),
      })),
      messages: rows.reverse().map(toMessage),
      hasMore: rows.length === 50,
    };
  }

  /**
   * Marks a conversation read up to now, used when a pushed message lands in a thread that's open
   * on screen (so there's nothing to re-fetch). No-op if already read past the last message.
   */
  async markRead(user: AuthUser, conversationId: string) {
    const part = await this.assertParticipant(user, conversationId);
    const conv = await this.prisma.conversation.findUniqueOrThrow({
      where: { id: conversationId },
      select: { lastMessageAt: true, participants: { select: { userId: true } } },
    });
    if (part && (!part.lastReadAt || part.lastReadAt < conv.lastMessageAt)) {
      await this.recordRead(user.id, conversationId, conv.participants.map((p) => p.userId));
    }
    return { ok: true };
  }

  /** Saves the read position and tells everyone: others get "Seen", the reader's other tabs clear the unread badge. */
  private async recordRead(userId: string, conversationId: string, participantIds: string[]) {
    const at = new Date();
    await this.prisma.conversationParticipant.update({
      where: { conversationId_userId: { conversationId, userId } },
      data: { lastReadAt: at },
    });
    this.realtime.read(participantIds, { conversationId, userId, at: at.toISOString() });
    this.push.chatRead(userId, conversationId);
  }

  async send(user: AuthUser, conversationId: string, dto: { body?: string; replyToId?: string; clientId?: string }, files: Express.Multer.File[] = [], ownershipRequest?: Prisma.MessageUncheckedCreateInput['ownershipRequest']) {
    await this.assertParticipant(user, conversationId);
    const text = plainText(dto.body ?? '');
    if (!text && !files.length) throw new BadRequestException('Message cannot be empty');
    const already = await this.sentBefore(user.id, conversationId, dto.clientId);
    if (already) return already;
    if (dto.replyToId) await this.assertMessage(conversationId, dto.replyToId);
    const attachments = await this.files.store(files);
    const saved = await this.prisma
      .$transaction(async (tx) => {
        const m = await tx.message.create({
          data: {
            conversationId,
            senderId: user.id,
            body: text,
            replyToId: dto.replyToId,
            clientId: dto.clientId,
            ownershipRequest,
            attachments: { create: attachments.map((a, position) => ({ ...a, position })) },
          },
          select: messageSelect,
        });
        await tx.conversation.update({ where: { id: conversationId }, data: { lastMessageAt: m.createdAt } });
        await tx.conversationParticipant.update({
          where: { conversationId_userId: { conversationId, userId: user.id } },
          data: { lastReadAt: m.createdAt },
        });
        return toMessage(m);
      })
      .catch(async (err) => {
        await this.files.discard(attachments);
        // The same message sent twice at once: the other one was stored, and announced, first.
        const twin = err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002' && (await this.sentBefore(user.id, conversationId, dto.clientId));
        if (!twin) throw err;
        return { twin };
      });
    if ('twin' in saved) return saved.twin;
    const message = saved;

    const { others, link } = await this.audience(user.id, conversationId);
    const preview = truncate(previewText({ ...message, deletedAt: null }), 120);
    // The message itself goes to every participant's open tabs (the sender's too, for their other
    // tabs). Messages get a toast but not a stored notification; the Messages badge tracks them.
    this.realtime.message([...others, user.id], { conversationId, message });
    this.realtime.toast(others, {
      text: `${user.displayName}: ${truncate(preview, 80)}`,
      link,
      topic: 'messages',
      ...(message.sender ? { from: message.sender, preview } : {}),
    });
    this.push.chat(others, { conversationId, senderName: user.displayName, senderAvatar: message.sender?.avatarUrl ?? null, preview, link });
    return message;
  }

  /** A message this person already sent with this browser id (a retry after a lost answer). */
  private async sentBefore(senderId: string, conversationId: string, clientId?: string) {
    if (!clientId) return null;
    const m = await this.prisma.message.findFirst({ where: { senderId, clientId, conversationId }, select: messageSelect });
    return m && toMessage(m);
  }

  /** Changes the text of my message, for a while after sending it. Everyone sees that it was edited. */
  async edit(user: AuthUser, conversationId: string, messageId: string, body: string) {
    await this.assertParticipant(user, conversationId);
    const old = await this.prisma.message.findFirst({
      where: { id: messageId, conversationId, isSystem: false, deletedAt: null },
      select: { senderId: true, createdAt: true, _count: { select: { attachments: true } } },
    });
    if (!old) throw new NotFoundException('Message not found');
    if (old.senderId !== user.id) throw new ForbiddenException('You can only edit your own messages');
    if (Date.now() - old.createdAt.getTime() > EDIT_WINDOW_MS) throw new BadRequestException('Messages can be edited for 15 minutes after sending');
    const text = plainText(body);
    if (!text && !old._count.attachments) throw new BadRequestException('Message cannot be empty');
    if (await this.prisma.ownershipRequest.count({ where: { messageId } })) throw new BadRequestException('A request can’t be edited');
    // What was reported (or taken down) must stay as it was.
    if (await this.prisma.report.count({ where: { targetType: 'MESSAGE', targetId: messageId } })) throw new BadRequestException('This message can no longer be edited');
    const message = toMessage(await this.prisma.message.update({ where: { id: messageId, deletedAt: null }, data: { body: text, editedAt: new Date() }, select: messageSelect }));
    const { others } = await this.audience(user.id, conversationId);
    this.realtime.messageUpdated([...others, user.id], { conversationId, messageId, body: message.body, editedAt: message.editedAt! });
    return message;
  }

  /** Photos, files or links shared in a chat. */
  async library(user: AuthUser, conversationId: string, kind: LibraryKind, cursor?: string) {
    await this.assertParticipant(user, conversationId);
    return this.shared.page(conversationId, kind, cursor);
  }

  /** Sets, changes or (null) takes back my reaction. Shown live; the message's author also gets a pop-up. */
  async react(user: AuthUser, conversationId: string, messageId: string, emoji: string | null) {
    await this.assertParticipant(user, conversationId);
    const { senderId } = await this.assertMessage(conversationId, messageId);
    const key = { messageId, userId: user.id };
    let isNew = false;
    if (emoji) {
      isNew = (await this.prisma.messageReaction.createMany({ data: [{ ...key, emoji }], skipDuplicates: true })).count > 0;
      if (!isNew) await this.prisma.messageReaction.updateMany({ where: key, data: { emoji } });
    } else {
      await this.prisma.messageReaction.deleteMany({ where: key });
    }
    const { others, link } = await this.audience(user.id, conversationId);
    this.realtime.reaction([...others, user.id], { conversationId, messageId, userId: user.id, emoji });
    if (isNew && senderId && others.includes(senderId)) {
      const from = await this.prisma.user.findUniqueOrThrow({ where: { id: user.id }, ...personSelect });
      const preview = `Reacted ${emoji} to your message`;
      this.realtime.toast([senderId], { text: `${user.displayName}: ${preview}`, link, topic: 'messages', from, preview });
    }
    return { messageId, emoji };
  }

  /** Deletes my message for everyone, with its files and reactions. */
  async remove(user: AuthUser, conversationId: string, messageId: string) {
    await this.assertParticipant(user, conversationId);
    const { senderId } = await this.assertMessage(conversationId, messageId);
    if (senderId !== user.id) throw new ForbiddenException('You can only delete your own messages');
    if (await this.prisma.ownershipRequest.count({ where: { messageId, status: { in: ['OPEN', 'PRICED', 'PAID'] } } })) throw new BadRequestException('Take your request back first');
    await this.prisma.message.update({ where: { id: messageId }, data: { deletedAt: new Date() } });
    // While a report is open the moderators still need the content; it's erased when they close it.
    const reported = await this.prisma.report.count({ where: { targetType: 'MESSAGE', targetId: messageId, status: 'OPEN' } });
    if (!reported) await this.files.erase(messageId);
    const { others } = await this.audience(user.id, conversationId);
    this.realtime.messageDeleted([...others, user.id], { conversationId, messageId });
    return { messageId, deleted: true };
  }

  /** A photo or file from a chat this person can see. */
  async attachment(user: AuthUser, conversationId: string, id: string) {
    const part = await this.assertParticipant(user, conversationId, true);
    // Staff handling a report may still open what was deleted since.
    return this.files.open(conversationId, id, !part);
  }

  /** A message people can reply or react to: in this conversation, and written by a person. */
  private async assertMessage(conversationId: string, id: string) {
    const m = await this.prisma.message.findFirst({ where: { id, conversationId, isSystem: false, deletedAt: null }, select: { senderId: true } });
    if (!m) throw new NotFoundException('Message not found');
    return m;
  }

  /** The other people in a conversation, and the page it lives on. */
  private async audience(userId: string, conversationId: string) {
    const conv = await this.prisma.conversation.findUniqueOrThrow({
      where: { id: conversationId },
      select: { commissionId: true, participants: { select: { userId: true } } },
    });
    return {
      others: conv.participants.map((p) => p.userId).filter((id) => id !== userId),
      link: conv.commissionId ? `/commissions/${conv.commissionId}` : `/messages/${conversationId}`,
    };
  }

  /** Opens (or reuses) a direct thread with another member, from the profile's Message button. */
  private readonly tiesCache = new TtlCache<Ties>(60_000, 500);

  /**
   * People to start a chat with (see people-search.ts for the ranking). An empty query gives
   * suggestions: who you've talked to most recently, then people you follow. Signed-in only and
   * capped, so it can't list every account; closed and suspended accounts are left out.
   */
  async searchPeople(user: AuthUser, rawQuery = '') {
    const people = rawQuery.trim() ? await this.findPeople(rawQuery, user) : await this.suggestPeople(user);
    return people.map((p) => ({ ...p, ...this.realtime.presence(p.id) }));
  }

  private async suggestPeople(user: AuthUser) {
    const ties = await this.tiesOf(user.id);
    const ids = [...new Set([...ties.chattedAt.keys(), ...ties.following])].slice(0, 40);
    const rows = await this.prisma.user.findMany({ where: { AND: [reachable(), { id: { in: ids, not: user.id } }] }, select: FOUND_PERSON });
    const byId = new Map(rows.map((r) => [r.id, r]));
    return ids
      .map((id) => byId.get(id))
      .filter((r) => r !== undefined)
      .slice(0, MAX_PEOPLE)
      .map((r) => ({
        id: r.id,
        username: r.username,
        displayName: r.displayName,
        avatarUrl: r.avatarUrl,
        reason: ties.chattedAt.has(r.id) ? ('chatted' as const) : ('following' as const),
      }));
  }

  /**
   * Members by name or username, with or without artworks. Needs two letters and gives eight at most, so
   * it can't list every account. `viewer`: the people they know come first.
   */
  async findPeople(rawQuery: string, viewer?: AuthUser, withMe = false) {
    const words = tokens(rawQuery).slice(0, 4);
    if (!words.length || rawQuery.trim().replace(/^@/, '').length < 2) return [];
    const ties = viewer ? await this.tiesOf(viewer.id) : NO_TIES;
    const available: Prisma.UserWhereInput = { AND: [reachable(), ...(viewer && !withMe ? [{ id: { not: viewer.id } }] : [])] };

    // Every query word must appear in the username or the display name, or be a close misspelling of it.
    const similar = await this.search.people(rawQuery);
    const matches: Prisma.UserWhereInput = {
      OR: [
        {
          AND: words.map((w) => ({
            OR: [{ username: { contains: w } }, { displayName: { contains: w, mode: 'insensitive' as const } }],
          })),
        },
        { id: { in: [...similar.keys()] } },
      ],
    };
    const network = [...new Set([...ties.chattedAt.keys(), ...ties.following, ...ties.followers])];
    const [close, everyone] = await Promise.all([
      // People you know are always considered, even when many strangers share the name…
      network.length
        ? this.prisma.user.findMany({ where: { AND: [available, matches, { id: { in: network } }] }, select: FOUND_PERSON, take: 50 })
        : Promise.resolve([]),
      // …plus the best-known matches from everyone else.
      this.prisma.user.findMany({
        where: { AND: [available, matches] },
        select: FOUND_PERSON,
        orderBy: { followers: { _count: 'desc' } },
        take: 50,
      }),
    ]);
    return rank(
      [...close, ...everyone].map((u) => ({ ...u, followers: u._count.followers })),
      rawQuery,
      ties,
      MAX_PEOPLE,
      similar,
    );
  }

  /** Typing sends a request every pause, so the person's chats and follows are reused for a minute. */
  private tiesOf(userId: string): Promise<Ties> {
    return this.tiesCache.get(userId, () => this.socialTies(userId));
  }

  /** Who this person talks to and follows: the signals that put friends above strangers. */
  private async socialTies(userId: string): Promise<Ties> {
    const [chats, following, followers] = await Promise.all([
      this.prisma.conversation.findMany({
        where: { participants: { some: { userId } } },
        orderBy: { lastMessageAt: 'desc' },
        take: 200,
        select: { lastMessageAt: true, participants: { where: { userId: { not: userId } }, select: { userId: true } } },
      }),
      this.prisma.follow.findMany({ where: { followerId: userId }, select: { followeeId: true }, orderBy: { createdAt: 'desc' }, take: 1000 }),
      this.prisma.follow.findMany({ where: { followeeId: userId }, select: { followerId: true }, take: 1000 }),
    ]);
    const chattedAt = new Map<string, Date>();
    for (const c of chats) for (const p of c.participants) if (!chattedAt.has(p.userId)) chattedAt.set(p.userId, c.lastMessageAt);
    return {
      chattedAt,
      following: new Set(following.map((f) => f.followeeId)),
      followers: new Set(followers.map((f) => f.followerId)),
    };
  }

  async startDirect(user: AuthUser, username: string) {
    const other = await this.prisma.user.findFirst({ where: { username: username.toLowerCase(), ...PUBLIC_MEMBER } });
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

type LastMessage = Parameters<typeof previewText>[0] & { isSystem: boolean; senderId: string | null; createdAt: Date };
const toLastMessage = ({ attachments, deletedAt, ...m }: LastMessage) => ({ ...m, body: truncate(previewText({ body: m.body, deletedAt, attachments }), 140) });
