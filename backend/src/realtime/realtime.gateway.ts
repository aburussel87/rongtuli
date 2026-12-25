import { Logger } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import { AuthService } from '../auth/auth.service';
import { isStaff } from '../common/interfaces/auth-user.interface';
import { PUBLIC_ARTWORK } from '../artworks/visible';
import { PrismaService } from '../database/prisma.service';
import { artworkRoom, roleRoom, sessionRoom, STAFF_ROOM, userRoom, type CommentTypingPayload, type DeliveredPayload, type PresencePayload, type TypingPayload } from './realtime.types';

const MAX_CONNECTION_MS = 60 * 60_000;
/** A page reload or the hourly reconnect shouldn't flash "offline" to the other person. */
const OFFLINE_GRACE_MS = 8_000;
/** Typing signals from one socket: at most one per conversation per this interval (stops are always sent). */
const TYPING_MIN_GAP_MS = 2_000;
/** Membership answers are cached per socket; leaving a conversation isn't possible, joining is rare. */
const MEMBERSHIP_TTL_MS = 5 * 60_000;
/** Any socket sending more than this many events in 10 s is disconnected. */
const MAX_EVENTS_PER_10S = 40;
/** "Away since" from a browser is believed at most this far back. */
const MAX_AWAY_MS = 15 * 60_000;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface SocketState {
  userId: string;
  /** conversationId → the other participants, and when that was looked up. */
  conversations: Map<string, { others: string[]; at: number } | null>;
  lastTyping: Map<string, number>;
  events: number[];
  /** On screen and used in the last few minutes. True until the browser says otherwise. */
  active: boolean;
  /** The artwork page this tab shows; `ready` once the server let it into the room. */
  artwork: { id: string; ready: boolean; canComment: boolean; typingAt: number } | null;
  /** How this person appears to others while writing a comment. */
  person: CommentTypingPayload['user'];
}

/**
 * Mostly push: the server tells tabs what changed. A browser may only send typing signals, that
 * messages arrived, whether its tab is in use, and which artwork page is open; all are checked and
 * rate-limited. The gateway also tracks who is active (in memory: fine for one API instance) and
 * tells conversation partners when that changes.
 * CORS, origin checks and buffer limits are configured on the adapter (see realtime.adapter.ts).
 */
@WebSocketGateway()
export class RealtimeGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer() server!: Server;
  private readonly logger = new Logger(RealtimeGateway.name);
  private readonly timers = new Map<string, NodeJS.Timeout>();
  private readonly state = new Map<string, SocketState>();
  /** Settles once a new socket was let in or refused. */
  private readonly admitted = new WeakMap<Socket, Promise<void>>();
  /** userId → number of sockets whose tab is in use. */
  private readonly online = new Map<string, number>();
  private readonly lastSeen = new Map<string, Date>();
  private readonly offlineTimers = new Map<string, NodeJS.Timeout>();

  constructor(
    private readonly auth: AuthService,
    private readonly prisma: PrismaService,
  ) {}

  handleConnection(socket: Socket): Promise<void> {
    const admitted = this.admit(socket);
    this.admitted.set(socket, admitted);
    return admitted;
  }

  private async admit(socket: Socket): Promise<void> {
    const ticket = (socket.handshake.auth as { ticket?: unknown } | undefined)?.ticket;
    // Only short-lived "ws" tickets are accepted; a session token is rejected by verifyToken's type check.
    const verified = typeof ticket === 'string' ? await this.auth.verifyToken(ticket, 'ws') : null;
    if (!verified) {
      socket.emit('unauthorized', { message: 'Invalid or expired ticket' });
      socket.disconnect(true);
      return;
    }
    const { authUser, user } = verified;
    socket.data.userId = authUser.id;
    await socket.join([userRoom(authUser.id), roleRoom(authUser.role), ...(authUser.sessionId ? [sessionRoom(authUser.sessionId)] : [])]);
    if (isStaff(authUser.role)) await socket.join(STAFF_ROOM);
    this.state.set(socket.id, {
      userId: authUser.id,
      conversations: new Map(),
      lastTyping: new Map(),
      events: [],
      active: true,
      artwork: null,
      person: { id: authUser.id, username: authUser.username, displayName: authUser.displayName, avatarUrl: user.avatarUrl },
    });

    // Rooms are fixed at connect time, so force a periodic reconnect to pick up any changes.
    this.timers.set(socket.id, setTimeout(() => socket.disconnect(true), MAX_CONNECTION_MS));
    this.cameOnline(authUser.id);
  }

  handleDisconnect(socket: Socket): void {
    const timer = this.timers.get(socket.id);
    if (timer) clearTimeout(timer);
    this.timers.delete(socket.id);
    const st = this.state.get(socket.id);
    this.state.delete(socket.id);
    if (!st) return;

    // Whoever this person was typing to shouldn't see "typing…" linger.
    for (const [conversationId, entry] of st.conversations) {
      if (entry && st.lastTyping.has(conversationId)) this.emitTyping(entry.others, { conversationId, userId: st.userId, typing: false });
    }
    this.stopCommentTyping(st);
    if (st.active) this.wentOffline(st.userId);
  }

  // ───────────── Typing ─────────────

  @SubscribeMessage('typing')
  async onTyping(@ConnectedSocket() socket: Socket, @MessageBody() body: unknown): Promise<void> {
    const st = this.state.get(socket.id);
    if (!st || !this.withinRate(socket, st)) return;
    const { conversationId, artworkId, typing } = (body ?? {}) as { conversationId?: unknown; artworkId?: unknown; typing?: unknown };
    if (artworkId !== undefined) {
      if (typeof typing === 'boolean' && st.artwork?.id === artworkId) this.commentTyping(st, typing);
      return;
    }
    if (typeof conversationId !== 'string' || !UUID_RE.test(conversationId) || typeof typing !== 'boolean') return;

    const now = Date.now();
    if (typing) {
      const last = st.lastTyping.get(conversationId) ?? 0;
      if (now - last < TYPING_MIN_GAP_MS) return;
      st.lastTyping.set(conversationId, now);
    } else {
      if (!st.lastTyping.has(conversationId)) return;
      st.lastTyping.delete(conversationId);
    }

    const others = await this.othersIn(st, conversationId);
    if (others?.length) this.emitTyping(others, { conversationId, userId: st.userId, typing });
  }

  // ───────────── Delivered ticks ─────────────

  /** { conversationId? }: new messages reached this tab (one chat, or, just after connecting, all of them). */
  @SubscribeMessage('delivered')
  async onDelivered(@ConnectedSocket() socket: Socket, @MessageBody() body: unknown): Promise<void> {
    await this.admitted.get(socket);
    const st = this.state.get(socket.id);
    if (!st || !this.withinRate(socket, st)) return;
    const { conversationId } = (body ?? {}) as { conversationId?: unknown };
    if (conversationId !== undefined && (typeof conversationId !== 'string' || !UUID_RE.test(conversationId))) return;
    const at = new Date();
    try {
      const changed = await this.prisma.$queryRaw<{ id: string }[]>`
        UPDATE "conversation_participants" p SET "last_delivered_at" = ${at}
        FROM "conversations" c
        WHERE c."id" = p."conversation_id" AND p."user_id" = ${st.userId}::uuid
          AND (${conversationId ?? null}::uuid IS NULL OR c."id" = ${conversationId ?? null}::uuid)
          AND (p."last_delivered_at" IS NULL OR p."last_delivered_at" < c."last_message_at")
        RETURNING p."conversation_id" AS id`;
      if (!changed.length) return;
      const others = await this.prisma.conversationParticipant.findMany({
        where: { conversationId: { in: changed.map((c) => c.id) }, userId: { not: st.userId } },
        select: { conversationId: true, userId: true },
      });
      for (const o of others) {
        const payload: DeliveredPayload = { conversationId: o.conversationId, userId: st.userId, at: at.toISOString() };
        this.server.to(userRoom(o.userId)).emit('delivered', payload);
      }
    } catch (err) {
      this.logger.warn(`delivered failed: ${(err as Error).message}`);
    }
  }

  // ───────────── Open artwork pages: live comments ─────────────

  /** The tab opened an artwork's page (or left it, with null). One artwork per tab. Answers whether it's let in. */
  @SubscribeMessage('watch-artwork')
  async onWatchArtwork(@ConnectedSocket() socket: Socket, @MessageBody() id: unknown): Promise<boolean> {
    // A page asks as soon as it connects, which can be before the ticket check is done.
    await this.admitted.get(socket);
    const st = this.state.get(socket.id);
    if (!st || !this.withinRate(socket, st)) return false;
    if (st.artwork) {
      this.stopCommentTyping(st);
      await socket.leave(artworkRoom(st.artwork.id));
      st.artwork = null;
    }
    if (typeof id !== 'string' || !UUID_RE.test(id)) return false;
    const watching = { id, ready: false, canComment: false, typingAt: 0 };
    st.artwork = watching;
    const artwork = await this.prisma.artwork.findFirst({
      where: { id, OR: [PUBLIC_ARTWORK, { artistId: st.userId }] },
      select: { allowComments: true },
    });
    // The tab may have moved on, or closed, meanwhile.
    if (st.artwork !== watching || !socket.connected) return false;
    if (!artwork) {
      st.artwork = null;
      return false;
    }
    await socket.join(artworkRoom(id));
    watching.canComment = artwork.allowComments;
    watching.ready = true;
    return true;
  }

  private commentTyping(st: SocketState, typing: boolean) {
    const art = st.artwork;
    if (!art?.ready || !art.canComment) return;
    if (!typing) return this.stopCommentTyping(st);
    const now = Date.now();
    if (now - art.typingAt < TYPING_MIN_GAP_MS) return;
    art.typingAt = now;
    this.emitCommentTyping(art.id, st, true);
  }

  private stopCommentTyping(st: SocketState) {
    if (!st.artwork?.typingAt) return;
    st.artwork.typingAt = 0;
    this.emitCommentTyping(st.artwork.id, st, false);
  }

  private emitCommentTyping(artworkId: string, st: SocketState, typing: boolean) {
    const payload: CommentTypingPayload = { artworkId, user: st.person, typing };
    this.server?.to(artworkRoom(artworkId)).except(userRoom(st.userId)).emit('comment-typing', payload);
  }

  /** Other participants of a conversation the socket's user belongs to, or null if they don't. */
  private async othersIn(st: SocketState, conversationId: string): Promise<string[] | null> {
    const cached = st.conversations.get(conversationId);
    if (cached === null) return null;
    if (cached && Date.now() - cached.at < MEMBERSHIP_TTL_MS) return cached.others;
    const parts = await this.prisma.conversationParticipant.findMany({ where: { conversationId }, select: { userId: true } });
    const ids = parts.map((p) => p.userId);
    const entry = ids.includes(st.userId) ? { others: ids.filter((id) => id !== st.userId), at: Date.now() } : null;
    // Keep the per-socket cache small; a bad actor guessing IDs can't grow it without bound.
    if (st.conversations.size > 200) st.conversations.clear();
    st.conversations.set(conversationId, entry);
    return entry?.others ?? null;
  }

  private emitTyping(userIds: string[], payload: TypingPayload) {
    if (userIds.length) this.server?.to(userIds.map(userRoom)).emit('typing', payload);
  }

  private withinRate(socket: Socket, st: SocketState): boolean {
    const now = Date.now();
    st.events = st.events.filter((t) => now - t < 10_000);
    st.events.push(now);
    if (st.events.length > MAX_EVENTS_PER_10S) {
      this.logger.warn(`Disconnecting a socket of user ${st.userId}: too many events`);
      socket.disconnect(true);
      return false;
    }
    return true;
  }

  // ───────────── Presence ─────────────

  /** { active, since? }: this tab is on screen and in use, or hidden or idle since then. */
  @SubscribeMessage('presence')
  async onPresence(@ConnectedSocket() socket: Socket, @MessageBody() body: unknown): Promise<void> {
    await this.admitted.get(socket);
    const st = this.state.get(socket.id);
    if (!st || !this.withinRate(socket, st)) return;
    const { active, since } = (body ?? {}) as { active?: unknown; since?: unknown };
    if (typeof active !== 'boolean' || active === st.active) return;
    st.active = active;
    if (active) return this.cameOnline(st.userId);
    const now = Date.now();
    this.wentOffline(st.userId, new Date(typeof since === 'number' && Number.isFinite(since) ? Math.min(now, Math.max(now - MAX_AWAY_MS, since)) : now));
  }

  presence(userId: string): { online: boolean; lastSeenAt: string | null } {
    // Someone reloading the page (within the grace time) still counts: the others weren't told they left.
    return { online: (this.online.get(userId) ?? 0) > 0 || this.offlineTimers.has(userId), lastSeenAt: this.lastSeen.get(userId)?.toISOString() ?? null };
  }

  private cameOnline(userId: string) {
    const pendingOffline = this.offlineTimers.get(userId);
    if (pendingOffline) {
      // Reconnected within the grace period: partners never saw them leave.
      clearTimeout(pendingOffline);
      this.offlineTimers.delete(userId);
    }
    const before = this.online.get(userId) ?? 0;
    this.online.set(userId, before + 1);
    if (before === 0 && !pendingOffline) void this.broadcastPresence(userId);
  }

  private wentOffline(userId: string, since?: Date) {
    const left = (this.online.get(userId) ?? 1) - 1;
    if (left > 0) {
      this.online.set(userId, left);
      return;
    }
    this.online.delete(userId);
    if (this.offlineTimers.has(userId)) return;
    this.offlineTimers.set(
      userId,
      setTimeout(() => {
        this.offlineTimers.delete(userId);
        if ((this.online.get(userId) ?? 0) > 0) return;
        this.lastSeen.set(userId, since ?? new Date());
        if (this.lastSeen.size > 50_000) this.lastSeen.delete(this.lastSeen.keys().next().value as string);
        void this.broadcastPresence(userId);
      }, OFFLINE_GRACE_MS),
    );
  }

  /** Only people who share a conversation with this user learn when they come and go. */
  private async broadcastPresence(userId: string) {
    try {
      const rows = await this.prisma.conversationParticipant.findMany({
        where: { userId: { not: userId }, conversation: { participants: { some: { userId } } } },
        select: { userId: true },
        distinct: ['userId'],
        take: 500,
      });
      if (!rows.length || !this.server) return;
      const payload: PresencePayload = { userId, ...this.presence(userId) };
      this.server.to(rows.map((r) => userRoom(r.userId))).emit('presence', payload);
    } catch (err) {
      this.logger.warn(`presence broadcast failed: ${(err as Error).message}`);
    }
  }

  /** Closes the sockets of devices that were signed out. Their next ticket request is refused. */
  disconnectSessions(sessionIds: string[]): void {
    if (sessionIds.length) this.server?.in(sessionIds.map(sessionRoom)).disconnectSockets(true);
  }

  /** Closes every socket of a user; they reconnect with a fresh ticket and fresh rooms. */
  async disconnectUser(userId: string): Promise<void> {
    if (!this.server) return;
    const sockets = await this.server.in(userRoom(userId)).fetchSockets();
    for (const s of sockets) s.disconnect(true);
    if (sockets.length) this.logger.log(`Closed ${sockets.length} socket(s) for user ${userId}`);
  }
}
