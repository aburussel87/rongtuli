import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { PushService } from '../push/push.service';
import { isStaffAlert, type PushKind } from '../push/push.types';
import { RealtimeGateway } from './realtime.gateway';
import { artworkRoom, CommentPayload, MessagePayload, MessageUpdatedPayload, NoticePayload, ReactionPayload, ReadPayload, STAFF_ROOM, Topic, userRoom } from './realtime.types';

/**
 * The one place that pushes events. Staff writes reach it via the audit interceptor; customer and
 * automatic changes (checkout, commission steps, timed jobs) call it from their services.
 */
@Injectable()
export class RealtimeService {
  private readonly logger = new Logger(RealtimeService.name);

  constructor(
    private readonly gateway: RealtimeGateway,
    private readonly prisma: PrismaService,
    private readonly push: PushService,
  ) {}

  /** Tell staff panels to refresh a topic. */
  staffChanged(topic: Topic): void {
    this.gateway.server?.to(STAFF_ROOM).emit('changed', { topic });
  }

  /** Tell specific users' open tabs to refresh a topic. */
  usersChanged(userIds: (string | null | undefined)[], topic: Topic): void {
    const rooms = [...new Set(userIds.filter((id): id is string => !!id))].map(userRoom);
    if (rooms.length) this.gateway.server?.to(rooms).emit('changed', { topic });
  }

  /**
   * New prices, to every open tab. They travel in the message: thousands of tabs asking for them
   * at the same moment would be the only expensive part.
   */
  pricesChanged(prices: object): void {
    this.gateway.server?.emit('prices', prices);
  }

  /**
   * Stores a notification, pops a toast for the person concerned and refreshes their open pages
   * about the notice's topic. The actor is never notified about their own action.
   */
  async notify(userId: string | null | undefined, notice: NoticePayload, actorId?: string): Promise<void> {
    if (!userId || userId === actorId) return;
    try {
      await this.prisma.notification.create({ data: { userId, text: shorten(notice.text), link: notice.link } });
      this.gateway.server?.to(userRoom(userId)).emit('notice', notice);
      this.gateway.server?.to(userRoom(userId)).emit('changed', { topic: 'notifications' });
      if (notice.topic) this.usersChanged([userId], notice.topic);
      if (notice.push === 'always') {
        const { text, link } = notice.alert ?? PRIVATE_ALERT;
        void this.push.notice(userId, { title: 'Tulio', body: text, link });
        return;
      }
      const kind = notice.push === false ? null : (notice.push ?? pushKindFor(notice.link));
      if (kind) void this.push.send(userId, kind, { title: 'Tulio', body: notice.text, link: notice.link });
    } catch (err) {
      // Notifications are a side effect; they must never fail the business action.
      this.logger.error(`notify failed: ${(err as Error).message}`);
    }
  }

  /** Toast only, not stored (e.g. new chat messages, which have their own unread badge). */
  toast(userIds: string[], notice: NoticePayload): void {
    const rooms = userIds.map(userRoom);
    if (rooms.length) this.gateway.server?.to(rooms).emit('notice', notice);
  }

  /** Pop a toast for every staff member (except the actor), without storing it per person. */
  staffNotice(notice: NoticePayload, actorId?: string): void {
    const server = this.gateway.server;
    if (!server) return;
    const room = actorId ? server.to(STAFF_ROOM).except(userRoom(actorId)) : server.to(STAFF_ROOM);
    room.emit('notice', notice);
    if (isStaffAlert(notice.topic)) this.push.staff(notice.topic, notice, actorId);
  }

  /** Delivers a new chat message straight into the participants' open threads. */
  message(userIds: string[], payload: MessagePayload): void {
    const rooms = [...new Set(userIds)].map(userRoom);
    if (rooms.length) this.gateway.server?.to(rooms).emit('message', payload);
  }

  /** Updates the reactions under a message in everyone's open chat. */
  reaction(userIds: string[], payload: ReactionPayload): void {
    const rooms = [...new Set(userIds)].map(userRoom);
    if (rooms.length) this.gateway.server?.to(rooms).emit('reaction', payload);
  }

  /** Shows an edited message's new text in everyone's open chat. */
  messageUpdated(userIds: string[], payload: MessageUpdatedPayload): void {
    const rooms = [...new Set(userIds)].map(userRoom);
    if (rooms.length) this.gateway.server?.to(rooms).emit('message-updated', payload);
  }

  /** Blanks a deleted message in everyone's open chat. */
  messageDeleted(userIds: string[], payload: { conversationId: string; messageId: string }): void {
    const rooms = [...new Set(userIds)].map(userRoom);
    if (rooms.length) this.gateway.server?.to(rooms).emit('message-deleted', payload);
  }

  /** Shows a new comment to everyone who has the artwork open. */
  commentAdded(payload: CommentPayload): void {
    this.gateway.server?.to(artworkRoom(payload.artworkId)).emit('comment', payload);
  }

  /** Takes a deleted or hidden comment off everyone's open page. */
  commentRemoved(artworkId: string, id: string): void {
    this.gateway.server?.to(artworkRoom(artworkId)).emit('comment-removed', { artworkId, id });
  }

  /** Read receipt: tells the other participants how far this person has read. */
  read(otherUserIds: string[], payload: ReadPayload): void {
    if (otherUserIds.length) this.gateway.server?.to(otherUserIds.map(userRoom)).emit('read', payload);
  }

  /** Whether a user is using the site right now, and when they were last seen (this API instance only). */
  presence(userId: string): { online: boolean; lastSeenAt: string | null } {
    return this.gateway.presence(userId);
  }

  disconnectSessions(sessionIds: string[]): void {
    this.gateway.disconnectSessions(sessionIds);
  }

  disconnectUser(userId: string): Promise<void> {
    return this.gateway.disconnectUser(userId);
  }
}

/** A phone can lie where others see it, so the reason is only shown inside Tulio. */
const PRIVATE_ALERT = { text: 'You have a notice from Tulio. Tap to read it.', link: '/notifications' };

/** A stored notification holds 300 characters; moderators may write more. */
const shorten = (text: string) => (text.length > 300 ? `${text.slice(0, 299)}…` : text);

/** Which push switch a notification falls under, from where it links. Null: don't push. */
function pushKindFor(link: string | undefined): PushKind | null {
  if (!link) return null;
  if (/^\/(orders|commissions|disputes|studio|jobs)(\/|$)/.test(link)) return 'orders';
  if (link.startsWith('/art/') || link.startsWith('/@')) return 'social';
  return null;
}
